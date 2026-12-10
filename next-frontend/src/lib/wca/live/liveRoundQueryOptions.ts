import type useAPI from "@/lib/wca/useAPI";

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
