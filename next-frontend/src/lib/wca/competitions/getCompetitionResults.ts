import { serverClient } from "@/lib/wca/wcaAPI";

export async function getCompetitionResults(competitionId: string) {
  return serverClient.GET("/v1/competitions/{competitionId}/results", {
    params: { path: { competitionId } },
  });
}
