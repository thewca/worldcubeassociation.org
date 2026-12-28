import { languages } from "./settings";

export function generateLocaleStaticParams() {
  return languages.map((locale) => ({ locale }));
}
