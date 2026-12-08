import "server-only";

import { notFound } from "next/navigation";
import { locale } from "next/root-params";
import { fallbackLng, isValidLanguageCode } from "./settings";

export async function getLocale() {
  const lng = (await locale()) ?? fallbackLng;
  if (!isValidLanguageCode(lng)) notFound();
  return lng;
}
