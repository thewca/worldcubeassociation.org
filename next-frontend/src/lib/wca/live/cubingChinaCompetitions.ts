import { serverClient } from "@/lib/wca/wcaAPI";
import type { LiveCompetition } from "./liveCompetition";

const CUBING_CHINA_ORIGIN = "https://cubing.com";
const CUBING_CHINA_HOSTS = new Set(["cubing.com", "cubingchina.com"]);
export const CUBING_CHINA_TIME_ZONE = "Asia/Shanghai";
const MAX_COMPETITIONS = 1_000;

function getCubingChinaCompetitionHref(website: string | null) {
  const url = URL.parse(website ?? "");
  if (
    !url ||
    !["https:", "http:"].includes(url.protocol) ||
    !CUBING_CHINA_HOSTS.has(url.hostname.replace(/^www\./, ""))
  ) {
    return;
  }

  if (/^\/competition\/[^/]+\/?$/.test(url.pathname)) {
    const livePath = `${url.pathname.replace(/\/$/, "")}/live`;
    return new URL(`${livePath}${url.search}`, CUBING_CHINA_ORIGIN).href;
  }

  return url.href;
}

export async function getCubingChinaLiveCompetitions(
  start: string,
): Promise<LiveCompetition[]> {
  const { data: competitions, response } = await serverClient.GET(
    "/v0/competitions",
    {
      params: {
        query: {
          scoretaking_software: "external",
          start,
          per_page: MAX_COMPETITIONS,
        },
      },
    },
  );

  if (!competitions) {
    throw new Error(`WCA competitions returned HTTP ${response.status}`);
  }

  return competitions.flatMap((competition) => {
    const { id, name, start_date, end_date, city, country_iso2, website } =
      competition;
    const externalHref = getCubingChinaCompetitionHref(website);
    if (!externalHref) return [];

    return [
      { id, name, start_date, end_date, city, country_iso2, externalHref },
    ];
  });
}
