// @vitest-environment node

import { describe, expect, it } from "vitest";
import { stripLocaleFromRouteTypes } from "./publicRouteTypes";

describe("stripLocaleFromRouteTypes", () => {
  it("turns the localized homepage into the public root route", () => {
    const generated = 'DynamicRoute<"/[locale]", { "locale": string }>';

    expect(stripLocaleFromRouteTypes(generated)).toBe('StaticRoute<"/">');
  });

  it("turns pages with only a locale parameter into static routes", () => {
    const generated = 'DynamicRoute<"/[locale]/about", { "locale": string }>';

    expect(stripLocaleFromRouteTypes(generated)).toBe('StaticRoute<"/about">');
  });

  it("preserves the remaining dynamic parameters", () => {
    const generated =
      'DynamicRoute<"/[locale]/competitions/[competitionId]/custom-tabs/[tabName]", { "locale": string; "competitionId": string; "tabName": string }>';

    expect(stripLocaleFromRouteTypes(generated)).toBe(
      'DynamicRoute<"/competitions/[competitionId]/custom-tabs/[tabName]", { "competitionId": string; "tabName": string }>',
    );
  });

  it("rewrites each locale-prefixed route in a generated declaration", () => {
    const generated = `export type Route =
  | DynamicRoute<"/[locale]/about", { "locale": string }>
  | DynamicRoute<"/[locale]/posts/[announcementId]", { "locale": string; "announcementId": string }>
  | DynamicRoute<"/api/auth/[...all]", { "all": string[] }>;`;

    expect(stripLocaleFromRouteTypes(generated)).toBe(`export type Route =
  | StaticRoute<"/about">
  | DynamicRoute<"/posts/[announcementId]", { "announcementId": string }>
  | DynamicRoute<"/api/auth/[...all]", { "all": string[] }>;`);
  });
});
