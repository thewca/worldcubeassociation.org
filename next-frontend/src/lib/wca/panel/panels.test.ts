import { afterEach, describe, expect, it, vi } from "vitest";
import { route } from "nextjs-routes";
import panelsData from "../../staticData/panels.json";
import {
  classicPanelPageHref,
  findFirstPanelForPage,
  getPanelPageIds,
  getPanelPageLinkTarget,
  isExternalHref,
  isPanelId,
  isPanelPageId,
  panelHasPage,
} from "./panels";

describe("panel config helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("only references valid page IDs in every panel definition", () => {
    for (const [panelId, panel] of Object.entries(panelsData.panels)) {
      expect(isPanelId(panelId)).toBe(true);

      if ("pages" in panel) {
        for (const pageId of panel.pages) {
          expect(isPanelPageId(pageId)).toBe(true);
        }
      }
    }

    expect(getPanelPageIds("admin").length).toBe(
      Object.keys(panelsData.pages).length,
    );
  });

  it("validates panel IDs and page IDs", () => {
    expect(isPanelId("board")).toBe(true);
    expect(isPanelId("senior_delegate")).toBe(true);
    expect(isPanelId("unknown")).toBe(false);

    expect(isPanelPageId("download-voters")).toBe(true);
    expect(isPanelPageId("does-not-exist")).toBe(false);
  });

  it("checks whether a page belongs to a panel", () => {
    expect(panelHasPage("board", "download-voters")).toBe(true);
    expect(panelHasPage("wic", "download-voters")).toBe(true);
    expect(panelHasPage("admin", "download-voters")).toBe(true);
    expect(panelHasPage("wfc", "download-voters")).toBe(false);
  });

  it("resolves the first accessible panel containing a page", () => {
    expect(
      findFirstPanelForPage(
        ["delegate", "wfc", "wic", "board"],
        "download-voters",
      ),
    ).toBe("wic");
    expect(
      findFirstPanelForPage(["delegate", "wfc"], "download-voters"),
    ).toBeUndefined();
    expect(findFirstPanelForPage(["unknown", "board"], "download-voters")).toBe(
      "board",
    );
  });

  it("distinguishes standalone Rails links from panel pages", () => {
    expect(getPanelPageLinkTarget("download-voters")).toBeUndefined();
    expect(getPanelPageLinkTarget("country-bands")).toEqual({
      kind: "rails",
      href: "/wfc/country-bands",
    });
  });

  it("detects external hrefs", () => {
    expect(
      isExternalHref("https://documents.worldcubeassociation.org/guide.pdf"),
    ).toBe(true);
    expect(isExternalHref(route({ pathname: "/about" }))).toBe(false);
  });

  it("builds classic Rails panel URLs with query params and hash", () => {
    vi.stubEnv(
      "NEXT_PUBLIC_WCA_FRONTEND_API_URL",
      "http://localhost:3000/api/",
    );

    expect(classicPanelPageHref("volunteer")).toBe(
      "http://localhost:3000/panel/volunteer",
    );
    expect(
      classicPanelPageHref("wrt", "edit-person", {
        wcaId: "2015TEST01",
        tags: ["a", "b"],
      }),
    ).toBe(
      "http://localhost:3000/panel/wrt?wcaId=2015TEST01&tags=a&tags=b#edit-person",
    );
  });
});
