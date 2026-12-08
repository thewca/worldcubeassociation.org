// @vitest-environment node

import {
  getRedirectUrl,
  getRewrittenUrl,
} from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { localizedPageResponse } from "./localizedPageResponse";

describe("localizedPageResponse", () => {
  it("redirects a locale-prefixed page to its public URL with the query string", () => {
    const request = new NextRequest(
      "https://example.test/de/about?source=link",
    );

    const response = localizedPageResponse(request);

    expect(response.status).toBe(307);
    expect(getRedirectUrl(response)).toBe(
      "https://example.test/about?source=link",
    );
  });

  it("rewrites a public page to the locale selected by the language cookie", () => {
    const request = new NextRequest("https://example.test/about?source=link", {
      headers: { cookie: "i18next-lng=de" },
    });

    const response = localizedPageResponse(request);

    expect(getRewrittenUrl(response)).toBe(
      "https://example.test/de/about?source=link",
    );
  });
});
