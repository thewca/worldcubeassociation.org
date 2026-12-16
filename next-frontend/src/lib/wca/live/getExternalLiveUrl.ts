import type { components } from "@/types/openapi";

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
    return `https://live.worldcubeassociation.org/link/competitions/${id}`;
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
