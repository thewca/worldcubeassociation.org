import type useAPI from "@/lib/wca/useAPI";

// Covers the gap between prefetching a round on hover and opening it
export const LIVE_ROUND_STALE_TIME = 10 * 1000;

export const liveRoundQueryOptions = (
  api: ReturnType<typeof useAPI>,
  competitionId: string,
  roundId: string,
) =>
  api.queryOptions(
    "get",
    "/v1/competitions/{competitionId}/live/rounds/{roundId}",
    { params: { path: { roundId, competitionId } } },
  );
