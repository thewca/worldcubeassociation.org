import { NextResponse, type NextRequest } from "next/server";
import { localizedPagePatterns } from "./localizedPagePatterns.generated";
import { publicPathname } from "./publicPathname";
import { resolveLanguage } from "./resolveLanguage";
import { storageKey } from "./settings";

const localizedPages = localizedPagePatterns.map(
  (pattern) => new RegExp(pattern),
);

// Internally rewrite public page URLs like /about to a locale-specific route
// so Next.js can serve the prerendered page for the visitor's language when available.
export function localizedPageResponse(
  request: NextRequest,
  requestHeaders?: Headers,
) {
  const { pathname } = request.nextUrl;
  const publicPath = publicPathname(pathname);
  const options = requestHeaders && { request: { headers: requestHeaders } };

  if (!localizedPages.some((page) => page.test(publicPath))) {
    return NextResponse.next(options);
  }

  const destination = request.nextUrl.clone();
  if (publicPath !== pathname) {
    destination.pathname = publicPath;
    return NextResponse.redirect(destination);
  }

  const lng = resolveLanguage(
    request.cookies.get(storageKey)?.value,
    request.headers.get("Accept-Language"),
  );
  destination.pathname = pathname === "/" ? `/${lng}` : `/${lng}${pathname}`;

  return NextResponse.rewrite(destination, options);
}
