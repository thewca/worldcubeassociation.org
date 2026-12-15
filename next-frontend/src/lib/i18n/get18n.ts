import "server-only";

import i18next from "./i18n";
import { getLocale } from "./getLocale";
import { defaultNamespace } from "./settings";

import type { UseTranslationOptions } from "react-i18next";

export async function getT(
  options?: UseTranslationOptions<typeof defaultNamespace>,
) {
  const lng = await getLocale();

  return {
    t: i18next.getFixedT(lng, defaultNamespace, options?.keyPrefix),
    i18n: i18next,
    lng,
  };
}
