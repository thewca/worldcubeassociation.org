import _ from "lodash";
import type { TFunction } from "i18next";
import type { components } from "@/types/openapi";

type TranslatableMessage = components["schemas"]["TranslatableMessage"];

export function translateMessage(
  t: TFunction,
  { key, params }: TranslatableMessage,
): string {
  const translatedParams = _.mapValues(params, (value) =>
    _.isObject(value) ? translateMessage(t, value) : value,
  );

  return t(key, translatedParams);
}
