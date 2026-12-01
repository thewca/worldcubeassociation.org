import { NextResponse, type NextRequest } from "next/server";
import { applySetCookies, getSessionCookie } from "better-auth/cookies";
import { auth } from "@/auth";
import { WCA_APP_NAME } from "@/auth.config";
import { publicPathname } from "@/lib/i18n/publicPathname";
import { resolveLanguage } from "@/lib/i18n/resolveLanguage";
import { storageKey } from "@/lib/i18n/settings";

/**
 * Load-bearing, not a leftover. Reading the session rotates the Rails access token, and
 * Doorkeeper lets a refresh token be spent only once. Next.js allows cookie writes in middleware
 * but not in server components, so rotating during a render would drop the new tokens and replay
 * the spent one until the session broke.
 *
 * Better Auth's own guidance is that middleware should only check for a cookie optimistically,
 * which covers authorization but not rotating an upstream token that server components read.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const destination = request.nextUrl.clone();
  const shouldRewrite = publicPathname(pathname) === pathname;

  if (shouldRewrite) {
    const lng = resolveLanguage(
      request.cookies.get(storageKey)?.value,
      request.headers.get("Accept-Language"),
    );
    destination.pathname = pathname === "/" ? `/${lng}` : `/${lng}${pathname}`;
  }

  // Most traffic on a public site is signed out, and there is nothing to rotate for it.
  const requestHeaders = new Headers(request.headers);
  const setCookies = getSessionCookie(request, { cookiePrefix: WCA_APP_NAME })
    ? (
        await auth.api.getSession({
          headers: requestHeaders,
          returnHeaders: true,
        })
      ).headers.getSetCookie()
    : [];

  if (setCookies.length > 0) {
    // Pass the rotated cookies into the render so it sees the refreshed session.
    applySetCookies(requestHeaders, setCookies);
  }
  const options = { request: { headers: requestHeaders } };
  const response = shouldRewrite
    ? NextResponse.rewrite(destination, options)
    : NextResponse.next(options);

  for (const setCookie of setCookies) {
    response.headers.append("set-cookie", setCookie);
  }

  return response;
}

export const config = {
  // Public files are at the root or under /payload. Nested page slugs can contain dots.
  matcher: ["/((?!api(?:/|$)|_next(?:/|$)|payload(?:/|$)|[^/]+\\.[^/]+$).*)"],
};
