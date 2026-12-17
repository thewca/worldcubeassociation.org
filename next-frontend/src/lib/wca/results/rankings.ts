import type { OpenapiQueryClient } from "openapi-react-query";
import type { paths } from "@/types/openapi";
import {
  DEFAULT_RANKING_EVENT,
  DEFAULT_RANKING_TYPE,
  GENDER_ALL,
  REGION_WORLD,
  SHOW_100_PERSONS,
} from "@/lib/wca/results/filterDefaults";

export function getRankingsFilters(params: URLSearchParams) {
  return {
    event: params.get("event_id") ?? DEFAULT_RANKING_EVENT,
    region: params.get("region") ?? REGION_WORLD,
    gender: params.get("gender") ?? GENDER_ALL,
    show: params.get("show") ?? SHOW_100_PERSONS,
    rankingType: params.get("type") ?? DEFAULT_RANKING_TYPE,
  };
}

export type RankingsFilters = ReturnType<typeof getRankingsFilters>;

export function getRankingsQueryOptions(
  api: OpenapiQueryClient<paths>,
  { event, region, gender, show, rankingType }: RankingsFilters,
) {
  return api.queryOptions(
    "get",
    "/v0/results/rankings/{event_id}/{type}",
    {
      params: {
        query: { gender, region, show },
        path: { event_id: event, type: rankingType },
      },
    },
    { refetchOnMount: true },
  );
}
