import type { OpenapiQueryClient } from "openapi-react-query";
import type { paths } from "@/types/openapi";
import { FOUR_PAD_FILTERABLE_EVENT_IDS } from "@/lib/wca/data/events";
import {
  DEFAULT_RANKING_EVENT,
  DEFAULT_RANKING_TYPE,
  GENDER_ALL,
  REGION_WORLD,
  SHOW_100_PERSONS,
} from "@/lib/wca/results/filterDefaults";

export function getRankingsFilters(params: URLSearchParams) {
  const event = params.get("event_id") ?? DEFAULT_RANKING_EVENT;

  return {
    event,
    region: params.get("region") ?? REGION_WORLD,
    gender: params.get("gender") ?? GENDER_ALL,
    show: params.get("show") ?? SHOW_100_PERSONS,
    rankingType: params.get("type") ?? DEFAULT_RANKING_TYPE,
    is4Pad:
      params.get("is_4_pad") === "true" &&
      FOUR_PAD_FILTERABLE_EVENT_IDS.includes(event),
  };
}

export type RankingsFilters = ReturnType<typeof getRankingsFilters>;

export function getRankingsQueryOptions(
  api: OpenapiQueryClient<paths>,
  { event, region, gender, show, rankingType, is4Pad }: RankingsFilters,
) {
  return api.queryOptions(
    "get",
    "/v0/results/rankings/{event_id}/{type}",
    {
      params: {
        query: { gender, region, show, is_4_pad: is4Pad },
        path: { event_id: event, type: rankingType },
      },
    },
    { refetchOnMount: true },
  );
}
