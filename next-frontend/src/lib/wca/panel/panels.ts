import type { RouteLiteral } from "nextjs-routes";
import { railsHref } from "@/components/RailsLink";

export type PanelPageHref = RouteLiteral | `https://${string}`;

export interface PanelPageDef {
  labelKey: string;
  /** Non-panel internal Next.js route or external https:// URL. */
  href?: PanelPageHref;
  /**
   * TODO: replace with `href` (or remove to render inside `/panel`) as each
   * standalone Rails page is migrated to Next.js.
   */
  railsPath?: string;
}

export const PANEL_PAGES = {
  "posting-dashboard": { labelKey: "panel.pages.posting_dashboard" },
  "edit-person": { labelKey: "panel.pages.edit_person" },
  "regions-manager": { labelKey: "panel.pages.regions_manager" },
  "groups-manager-admin": { labelKey: "panel.pages.groups_manager_admin" },
  "banned-competitors": { labelKey: "panel.pages.banned_competitors" },
  translators: { labelKey: "panel.pages.translators" },
  "dues-export": { labelKey: "panel.pages.dues_export" },
  "country-bands": {
    labelKey: "panel.pages.country_bands",
    railsPath: "/wfc/country-bands",
  },
  "delegate-probations": { labelKey: "panel.pages.delegate_probations" },
  "xero-users": { labelKey: "panel.pages.xero_users" },
  "dues-redirect": { labelKey: "panel.pages.dues_redirect" },
  "delegate-forms": { labelKey: "panel.pages.delegate_forms" },
  regions: { labelKey: "panel.pages.regions" },
  "subordinate-delegate-claims": {
    labelKey: "panel.pages.subordinate_delegate_claims",
    railsPath: "/panel/pending-claims",
  },
  "subordinate-upcoming-competitions": {
    labelKey: "panel.pages.subordinate_upcoming_competitions",
    railsPath: "/competitions/for_senior",
  },
  "leader-forms": { labelKey: "panel.pages.leader_forms" },
  "groups-manager": { labelKey: "panel.pages.groups_manager" },
  "important-links": { labelKey: "panel.pages.important_links" },
  "senior-delegates-list": { labelKey: "panel.pages.senior_delegates_list" },
  "leaders-admin": { labelKey: "panel.pages.leaders_admin" },
  "board-editor": { labelKey: "panel.pages.board_editor" },
  "officers-editor": { labelKey: "panel.pages.officers_editor" },
  "regions-admin": { labelKey: "panel.pages.regions_admin" },
  "download-voters": { labelKey: "panel.pages.download_voters" },
  "generate-db-token": {
    labelKey: "panel.pages.generate_db_token",
    railsPath: "/panel/generate_db_token",
  },
  "sanity-check-results": {
    labelKey: "panel.pages.sanity_check_results",
    railsPath: "/admin/sanity-check",
  },
  "approve-avatars": { labelKey: "panel.pages.approve_avatars" },
  "edit-person-requests": { labelKey: "panel.pages.edit_person_requests" },
  "anonymization-script": { labelKey: "panel.pages.anonymization_script" },
  "server-status": {
    labelKey: "panel.pages.server_status",
    railsPath: "/server-status",
  },
  "run-validators": { labelKey: "panel.pages.run_validators" },
  "create-new-comers": { labelKey: "panel.pages.create_new_comers" },
  "check-records": { labelKey: "panel.pages.check_records" },
  "compute-auxiliary-data": { labelKey: "panel.pages.compute_auxiliary_data" },
  "generate-data-exports": { labelKey: "panel.pages.generate_data_exports" },
  "fix-results": { labelKey: "panel.pages.fix_results" },
  "merge-profiles": {
    labelKey: "panel.pages.merge_profiles",
    railsPath: "/panel-page/merge-profiles",
  },
  "merge-users": { labelKey: "panel.pages.merge_users" },
  "helpful-queries": { labelKey: "panel.pages.helpful_queries" },
} as const satisfies Record<string, PanelPageDef>;

export type PanelPageId = keyof typeof PANEL_PAGES;

export function isPanelPageId(value: string): value is PanelPageId {
  return Object.prototype.hasOwnProperty.call(PANEL_PAGES, value);
}

const ALL_PANEL_PAGE_IDS: readonly PanelPageId[] =
  Object.keys(PANEL_PAGES).filter(isPanelPageId);

export interface PanelDef {
  labelKey: string;
  pages: readonly PanelPageId[];
}

export const PANELS = {
  admin: {
    labelKey: "layouts.navigation.panels.admin",
    pages: ALL_PANEL_PAGE_IDS,
  },
  volunteer: {
    labelKey: "layouts.navigation.panels.volunteer",
    pages: [],
  },
  delegate: {
    labelKey: "layouts.navigation.panels.delegate",
    pages: ["important-links", "banned-competitors"],
  },
  wapc: {
    labelKey: "layouts.navigation.panels.wapc",
    pages: ["banned-competitors"],
  },
  wfc: {
    labelKey: "layouts.navigation.panels.wfc",
    pages: [
      "dues-export",
      "country-bands",
      "xero-users",
      "dues-redirect",
      "delegate-probations",
    ],
  },
  wrt: {
    labelKey: "layouts.navigation.panels.wrt",
    pages: [
      "posting-dashboard",
      "edit-person-requests",
      "edit-person",
      "approve-avatars",
      "anonymization-script",
      "run-validators",
      "create-new-comers",
      "check-records",
      "compute-auxiliary-data",
      "generate-data-exports",
      "fix-results",
      "sanity-check-results",
      "merge-profiles",
      "merge-users",
      "helpful-queries",
    ],
  },
  wst: {
    labelKey: "layouts.navigation.panels.wst",
    pages: ["translators", "server-status"],
  },
  board: {
    labelKey: "layouts.navigation.panels.board",
    pages: [
      "senior-delegates-list",
      "leaders-admin",
      "regions-manager",
      "delegate-probations",
      "groups-manager-admin",
      "board-editor",
      "officers-editor",
      "regions-admin",
      "banned-competitors",
      "download-voters",
    ],
  },
  leader: {
    labelKey: "layouts.navigation.panels.leader",
    pages: ["leader-forms", "groups-manager"],
  },
  senior_delegate: {
    labelKey: "layouts.navigation.panels.senior_delegate",
    pages: [
      "delegate-forms",
      "regions",
      "delegate-probations",
      "subordinate-delegate-claims",
      "subordinate-upcoming-competitions",
    ],
  },
  wic: {
    labelKey: "layouts.navigation.panels.wic",
    pages: [
      "download-voters",
      "banned-competitors",
      "delegate-probations",
      "helpful-queries",
    ],
  },
  weat: {
    labelKey: "layouts.navigation.panels.weat",
    pages: ["banned-competitors", "delegate-probations", "helpful-queries"],
  },
  wqac: {
    labelKey: "layouts.navigation.panels.wqac",
    pages: ["helpful-queries"],
  },
} as const satisfies Record<string, PanelDef>;

export type PanelId = keyof typeof PANELS;

export function isPanelId(value: string): value is PanelId {
  return Object.prototype.hasOwnProperty.call(PANELS, value);
}

export function getPanelPageIds(panelId: PanelId): readonly PanelPageId[] {
  return PANELS[panelId].pages;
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
