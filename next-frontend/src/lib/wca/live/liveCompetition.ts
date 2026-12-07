import type { components } from "@/types/openapi";
import {
  WCA_LIVE_ORIGIN,
  type WcaLiveCompetition,
} from "./wcaLiveCompetitions";

type CompetitionIndex = components["schemas"]["CompetitionIndex"];

export type LiveCompetition = Pick<
  CompetitionIndex,
  "id" | "name" | "start_date" | "end_date"
> &
  Partial<Pick<CompetitionIndex, "country_iso2" | "city">> & {
    wcaLiveHref?: `https://${string}`;
  };

export function toLiveCompetition(
  competition: WcaLiveCompetition,
): LiveCompetition {
  const countries = new Set(
    competition.venues.map(({ country }) => country.iso2),
  );

  return {
    id: competition.wcaId,
    name: competition.name,
    start_date: competition.startDate,
    end_date: competition.endDate,
    country_iso2: countries.size === 1 ? [...countries][0] : undefined,
    wcaLiveHref: `${WCA_LIVE_ORIGIN}/competitions/${encodeURIComponent(competition.id)}`,
  };
}
