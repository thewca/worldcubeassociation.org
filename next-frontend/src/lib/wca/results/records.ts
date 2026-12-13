import { OpenapiQueryClient } from "openapi-react-query";
import _ from "lodash";
import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import { operations, paths } from "@/types/openapi";

export const REGION_WORLD = "world";
const GENDER_ALL = "All";

export function getRecordsFilters(searchParams: URLSearchParams) {
  const showParam = searchParams.get("show");
  return {
    eventIds: _.intersection(
      WCA_EVENT_IDS,
      searchParams.get("event")?.split(",") ?? [],
    ),
    region: searchParams.get("region") ?? REGION_WORLD,
    gender: searchParams.get("gender") ?? GENDER_ALL,
    show:
      showParam === "history" || showParam === "mixed history"
        ? "history"
        : showParam === "separate"
          ? "separate"
          : "mixed",
  };
}

export type RecordsQuery = Pick<
  NonNullable<operations["getRecords"]["parameters"]["query"]>,
  "gender" | "region" | "show"
>;

export function getRecordsQueryOptions(
  api: OpenapiQueryClient<paths>,
  { gender, region, show }: RecordsQuery,
) {
  const dataset = show === "history" ? "history" : "mixed";

  return api.queryOptions(
    "get",
    "/v0/results/records",
    { params: { query: { gender, region, show: dataset } } },
    { refetchOnMount: true },
  );
}
