import type { RouteLiteral } from "nextjs-routes";
import { railsHref } from "@/components/RailsLink";
import panelsData from "../../staticData/panels.json";

export type PanelPageHref = RouteLiteral | `https://${string}`;

export interface PanelPageDef {
  key: string;
  labelKey: string;
  /** Non-panel internal Next.js route or external https:// URL. */
  href?: PanelPageHref;
  /**
   * TODO: replace with `href` (or remove to render inside `/panel`) as each
   * standalone Rails page is migrated to Next.js.
   */
  railsPath?: string;
  migrated?: boolean;
}

export const PANEL_PAGES = panelsData.pages satisfies Record<
  string,
  PanelPageDef
>;

export type PanelPageId = keyof typeof PANEL_PAGES;

export function isPanelPageId(value: string): value is PanelPageId {
  return Object.prototype.hasOwnProperty.call(PANEL_PAGES, value);
}

const ALL_PANEL_PAGE_IDS: readonly PanelPageId[] =
  Object.keys(PANEL_PAGES).filter(isPanelPageId);

export const PANELS = panelsData.panels;

export type PanelId = keyof typeof PANELS;

export function isPanelId(value: string): value is PanelId {
  return Object.prototype.hasOwnProperty.call(PANELS, value);
}

export function getPanelPageIds(panelId: PanelId): readonly PanelPageId[] {
  const panel = PANELS[panelId];

  if ("allPages" in panel && panel.allPages) {
    return ALL_PANEL_PAGE_IDS;
  }

  const pages: readonly string[] = "pages" in panel ? panel.pages : [];

  return pages.filter(isPanelPageId);
}

export function panelHasPage(panelId: PanelId, pageId: PanelPageId): boolean {
  return getPanelPageIds(panelId).includes(pageId);
}

export function findFirstPanelForPage(
  accessiblePanels: readonly string[],
  pageId: PanelPageId,
): PanelId | undefined {
  return accessiblePanels
    .filter(isPanelId)
    .find((panelId) => panelHasPage(panelId, pageId));
}

export function isExternalHref(
  href: PanelPageHref,
): href is `https://${string}` {
  return href.startsWith("https://");
}

export function getPanelPageLinkTarget(
  pageId: PanelPageId,
):
  | { kind: "link"; href: PanelPageHref }
  | { kind: "rails"; href: string }
  | undefined {
  const entry: PanelPageDef = PANEL_PAGES[pageId];

  if (entry.href !== undefined) {
    return { kind: "link", href: entry.href };
  }

  if (entry.railsPath !== undefined) {
    return { kind: "rails", href: entry.railsPath };
  }

  return undefined;
}

/**
 * Builds the legacy Rails URL for an unmigrated panel or panel page,
 * preserving query parameters before the `#pageId` fragment.
 *
 * TODO: remove once all panel pages are migrated to Next.js.
 */
export function classicPanelPageHref(
  panelId: PanelId,
  pageId?: PanelPageId,
  searchParams?: Record<string, string | string[] | undefined>,
): string {
  const url = new URL(`/panel/${panelId}`, railsHref("/"));

  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((item) => url.searchParams.append(key, item));
      } else if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    });
  }

  if (pageId) {
    url.hash = pageId;
  }

  return url.href;
}
