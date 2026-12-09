import parser from "accept-language-parser";
import { coerceLanguageCode, fallbackLng, languages } from "./settings";

export function resolveLanguage(
  cookie: string | undefined,
  header: string | null,
) {
  if (cookie) return coerceLanguageCode(cookie);

  // Prefer an exact match before falling back from a regional code.
  const accepted = parser
    .parse(header ?? undefined)
    .map(
      (language) =>
        parser.pick(languages, [language]) ??
        parser.pick(languages, [language], { loose: true }),
    )
    .find((language) => language !== null);

  return coerceLanguageCode(accepted ?? fallbackLng);
}
