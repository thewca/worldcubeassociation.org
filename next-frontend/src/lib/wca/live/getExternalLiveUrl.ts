import { parseActivityCode } from "@/lib/wca/wcif/rounds";
import type { components } from "@/types/openapi";

const WCA_LIVE_URL = "https://live.worldcubeassociation.org";
const WCA_LIVE_LINK_URL = `${WCA_LIVE_URL}/link`;
export const WCA_LIVE_COMPETITIONS_URL = `${WCA_LIVE_URL}/competitions/`;
const CUBING_CHINA_HOSTS = new Set(["cubing.com", "cubingchina.com"]);

export function getExternalLiveUrl({
  id,
  scoretaking_software,
  website,
}: Pick<
  components["schemas"]["V1CompetitionInfo"],
  "id" | "scoretaking_software" | "website"
>) {
  if (scoretaking_software === "wca_live") {
    return `${WCA_LIVE_LINK_URL}/competitions/${id}`;
  }

  if (scoretaking_software !== "external" || !website) return;

  const url = URL.parse(website);
  if (
    !url ||
    !["https:", "http:"].includes(url.protocol) ||
    !CUBING_CHINA_HOSTS.has(url.hostname.replace(/^www\./, ""))
  ) {
    return;
  }

  const match = /^\/competition\/([^/]+)(?:\/live)?\/?$/.exec(url.pathname);
  if (!match) return;

  return `https://cubing.com/competition/${match[1]}/live${url.search}`;
}

export function getWcaLiveRoundUrl(competitionId: string, roundWcifId: string) {
  const { eventId, roundNumber } = parseActivityCode(roundWcifId);

  return `${WCA_LIVE_LINK_URL}/competitions/${competitionId}/rounds/${eventId}/${roundNumber}`;
}
