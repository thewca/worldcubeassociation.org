import { isValidLanguageCode } from "./settings";

export function publicPathname(pathname: string) {
  const [, firstSegment = ""] = pathname.split("/", 2);

  return isValidLanguageCode(firstSegment)
    ? pathname.slice(firstSegment.length + 1) || "/"
    : pathname;
}
