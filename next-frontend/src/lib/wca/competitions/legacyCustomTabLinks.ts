import { route } from "nextjs-routes";
import type { components } from "@/types/openapi";

type CompetitionTabs = Pick<
  components["schemas"]["V1CompetitionInfo"],
  "id" | "tabs"
>;

// Rails CompetitionTab#slug is "<id>-<parameterized name>". The globally unique
// tab id remains valid even when the competition or tab is renamed.
const CUSTOM_TAB_SLUG = /^#(\d+)-/;

export function customTabRouteForLegacyHash(
  hash: string,
  competition: CompetitionTabs,
) {
  const tabId = hash.match(CUSTOM_TAB_SLUG)?.[1];
  const tab = competition.tabs.find((tab) => tab.id.toString() === tabId);

  if (!tab) return undefined;

  return route({
    pathname: "/competitions/[competitionId]/custom-tabs/[tabName]",
    query: {
      competitionId: competition.id,
      tabName: encodeURIComponent(tab.name),
    },
  });
}

const WCA_BASE_URL = "https://www.worldcubeassociation.org";
const WCA_HOSTNAMES = [
  "www.worldcubeassociation.org",
  "worldcubeassociation.org",
];
const LEGACY_COMPETITION_PATH = /^\/competitions\/[a-zA-Z0-9]+\/?$/;

export function resolveLegacyCustomTabLink(
  href: string,
  competition: CompetitionTabs,
) {
  if (!href.startsWith("/") && !/^https?:\/\//i.test(href)) return href;
  if (!URL.canParse(href, WCA_BASE_URL)) return href;

  const url = new URL(href, WCA_BASE_URL);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    !WCA_HOSTNAMES.includes(url.hostname) ||
    url.port ||
    url.username ||
    url.password ||
    !LEGACY_COMPETITION_PATH.test(url.pathname)
  ) {
    return href;
  }

  // Old information links can contain a competition id that no longer exists.
  // Only the current competition's own tab ids let us recover the destination
  // without guessing or altering links to other competitions.
  const target = customTabRouteForLegacyHash(url.hash, competition);
  return target ? `${target}${url.search}` : href;
}
