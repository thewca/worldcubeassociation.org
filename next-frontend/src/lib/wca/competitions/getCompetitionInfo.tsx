import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { fetchWithManagerAccess } from "@/lib/wca/competitions/fetchWithManagerAccess";

import { cacheLife } from "next/cache";
import { cache } from "react";

async function getPublicCompetitionInfo(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v1/competitions/{competitionId}", {
    params: { path: { competitionId } },
  });
}

const getManagedCompetitionInfo = cache(
  async (competitionId: string, authToken: string) =>
    serializableServerClientWithToken(authToken).GET(
      "/v1/competitions/{competitionId}",
      { params: { path: { competitionId } } },
    ),
);

export async function getCompetitionInfo(competitionId: string) {
  return fetchWithManagerAccess(
    competitionId,
    () => getPublicCompetitionInfo(competitionId),
    (authToken) => getManagedCompetitionInfo(competitionId, authToken),
  );
}
