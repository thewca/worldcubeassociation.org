/**
 * Minimal Weblate REST client for the Payload CMS component.
 *
 * The component is created with `vcs: "local"` / `repo: "local:"`, so Weblate
 * owns a git repo it manages itself and there is no external repository of
 * generated JSON to keep in sync. Files move in and out purely over the API:
 * we upload the source strings, translators work in Weblate, we download the
 * translated files back. See weblate/seed-payload.sh.
 *
 * `file_format: "webextension"` is deliberate: it is a flat map, so dotted keys
 * like `home:blocks[a1].body#0.1.0` round-trip (`json-nested` would split them
 * on the dots), and unlike plain `json` each unit carries a `description` that
 * Weblate shows translators as a hint.
 */
import _ from "lodash";

const url = process.env.WEBLATE_URL ?? "http://localhost:8080";
const token = process.env.WEBLATE_TOKEN;
const project = process.env.WEBLATE_PROJECT ?? "wca";
const component = process.env.WEBLATE_COMPONENT ?? "payload";

export const weblateConfigured = Boolean(token);

function headers(): HeadersInit {
  if (!token) {
    throw new Error(
      "WEBLATE_TOKEN is not set; cannot talk to Weblate. Get a token from " +
        `${url}/accounts/profile/#api`,
    );
  }
  return { Authorization: `Token ${token}` };
}

async function call(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${url}/api${path}`, {
    ...init,
    headers: { ...headers(), ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      `Weblate ${init?.method ?? "GET"} ${path} failed: ${res.status} ${await res.text()}`,
    );
  }
  return res;
}

/**
 * Payload locale -> the language code Weblate expects in an API path.
 *
 * Weblate has its own language database and does not know several of WCA's
 * codes: there is no `es-ES` (it is plain `es`), and Chinese is script-based
 * (`zh_Hans`/`zh_Hant`) rather than region-based. Everything not listed here is
 * a plain two-letter code that both sides already agree on.
 *
 * Note this is NOT the same as the `language_code` the component reports:
 * `language_code_style: linux` renders `zh_Hans` as `zh_CN` in listings, but
 * only `zh_Hans` resolves in a URL. Always address Weblate with these codes.
 */
const WEBLATE_LANGUAGE_CODES: Record<string, string> = {
  "es-ES": "es",
  "es-419": "es_419",
  "fr-CA": "fr_CA",
  "pt-BR": "pt_BR",
  "zh-CN": "zh_Hans",
  "zh-TW": "zh_Hant",
};

export function weblateCode(locale: string): string {
  return WEBLATE_LANGUAGE_CODES[locale] ?? locale;
}

async function translationExists(code: string): Promise<boolean> {
  const res = await fetch(
    `${url}/api/translations/${project}/${component}/${code}/`,
    { headers: headers(), cache: "no-store" },
  );
  return res.ok;
}

/**
 * Create the translation for `locale` if the component lacks one, and return
 * the Weblate code to address it by.
 *
 * Existence is checked rather than inferred from the POST, because Weblate
 * answers "this language already exists" and "I have never heard of this
 * language" with the same 400 and the same `Could not add 'x'!` message. An
 * earlier version treated every 400 as benign and silently skipped six locales.
 */
export async function ensureLanguage(locale: string): Promise<string> {
  const code = weblateCode(locale);
  if (await translationExists(code)) return code;

  await fetch(`${url}/api/components/${project}/${component}/translations/`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ language_code: code }),
    cache: "no-store",
  });

  if (!(await translationExists(code))) {
    throw new Error(
      `Weblate has no language for Payload locale "${locale}" (tried "${code}"). ` +
        "Add a mapping to WEBLATE_LANGUAGE_CODES in weblate.ts.",
    );
  }
  return code;
}

/** One unit in a WebExtension JSON file. */
export interface Unit {
  message: string;
  description?: string;
}

function jsonFile(units: Record<string, Unit>, name: string): FormData {
  const form = new FormData();
  form.append("file", new Blob([JSON.stringify(units, null, 2)]), name);
  return form;
}

/**
 * Replace the source file. `method=replace` is what lets strings that no longer
 * exist in Payload disappear from Weblate — with `translate` they would linger
 * forever as orphaned units.
 *
 * Overwriting is safe for us because Payload is the only place English is
 * edited, and `strings` is always the complete source set rather than a diff.
 */
export async function pushSource(units: Record<string, Unit>): Promise<void> {
  const form = jsonFile(units, "en.json");
  form.append("method", "replace");
  await call(`/translations/${project}/${component}/en/file/`, {
    method: "POST",
    body: form,
  });
}

// The largest page Weblate's units endpoints allow.
const WEBLATE_MAX_PAGE_SIZE = 10000;

interface SourceUnit {
  id: number;
  context: string;
  extra_flags: string;
}

/**
 * Put Payload's `maxLength` on the matching English units as a `max-length`
 * flag, so Weblate warns translators before they save a translation Payload
 * would reject. WebExtension JSON cannot carry flags in the file, so this goes
 * through the units API, and only units whose flag differs are patched.
 */
export async function setMaxLengthFlags(
  maxLengths: Record<string, number>,
): Promise<void> {
  if (_.isEmpty(maxLengths)) return;

  const res = await call(
    `/translations/${project}/${component}/en/units/?page_size=${WEBLATE_MAX_PAGE_SIZE}`,
  );
  const body: { results: SourceUnit[] } = await res.json();

  const patches = body.results.flatMap((unit) => {
    const maxLength = maxLengths[unit.context];
    if (maxLength === undefined) return [];
    const flag = `max-length:${maxLength}`;
    const otherFlags = unit.extra_flags
      .split(",")
      .map((existingFlag) => existingFlag.trim())
      .filter(
        (existingFlag) =>
          existingFlag !== "" && !existingFlag.startsWith("max-length:"),
      );
    const extraFlags = [...otherFlags, flag].join(", ");
    return extraFlags === unit.extra_flags ? [] : [{ id: unit.id, extraFlags }];
  });

  await Promise.all(
    patches.map(({ id, extraFlags }) =>
      call(`/units/${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extra_flags: extraFlags }),
      }),
    ),
  );
}

/**
 * Seed an existing translation into Weblate. Only used by the one-time
 * `seed` migration — routine syncs must never push translations upward or
 * they would clobber newer work done by translators.
 */
export async function pushTranslations(
  locale: string,
  strings: Record<string, string>,
): Promise<{ accepted: number; total: number }> {
  const code = weblateCode(locale);
  const form = jsonFile(
    _.mapValues(strings, (message) => ({ message })),
    `${code}.json`,
  );
  form.append("method", "translate");
  const res = await call(
    `/translations/${project}/${component}/${code}/file/`,
    {
      method: "POST",
      body: form,
    },
  );
  const body: { accepted: number; total: number } = await res.json();
  return { accepted: body.accepted, total: body.total };
}

/** Download the translated file for `code` as a flat key/value map. */
export async function pullTranslations(
  locale: string,
): Promise<Record<string, string>> {
  const code = weblateCode(locale);
  const res = await call(`/translations/${project}/${component}/${code}/file/`);
  const body: Record<string, Partial<Unit>> = await res.json();
  // Untranslated units come back as empty strings; treat them as absent so a
  // blank never overwrites anything in Payload.
  return _.pickBy(
    _.mapValues(body, (unit) => unit.message),
    (value): value is string =>
      typeof value === "string" && value.trim() !== "",
  );
}
