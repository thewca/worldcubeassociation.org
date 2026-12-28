import { OpenapiQueryClient } from "openapi-react-query";
import _ from "lodash";
import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import { paths } from "@/types/openapi";
import { GENDER_ALL, REGION_WORLD } from "@/lib/wca/results/filterDefaults";

export type RecordsFilters = {
  eventIds: string[];
  region: string;
  gender: string;
  view: "current" | "history";
  groupBy: "event" | "type";
};

export function getRecordsFilters(
  searchParams: URLSearchParams,
): RecordsFilters {
  let history = searchParams.get("view") === "history";
  let groupedByType = searchParams.get("group_by") === "type";

  // Legacy show links combine the view and grouping. Mixed and Slim use the defaults.
  const show = searchParams.get("show");
  if (show) {
    history = show === "history" || show === "mixed history";
    groupedByType = show === "separate";
  }

  return {
    eventIds: _.intersection(
      WCA_EVENT_IDS,
      searchParams.get("event")?.split(",") ?? [],
    ),
    region: searchParams.get("region") ?? REGION_WORLD,
    gender: searchParams.get("gender") ?? GENDER_ALL,
    view: history ? "history" : "current",
    groupBy: groupedByType ? "type" : "event",
  };
}

export type RecordsQueryFilters = Pick<
  RecordsFilters,
  "gender" | "region" | "view"
>;

export function getRecordsQueryOptions(
  api: OpenapiQueryClient<paths>,
  { gender, region, view }: RecordsQueryFilters,
) {
  const show = view === "history" ? "history" : "mixed";

  return api.queryOptions(
    "get",
    "/v0/results/records",
    { params: { query: { gender, region, show } } },
    { refetchOnMount: true },
  );
}
