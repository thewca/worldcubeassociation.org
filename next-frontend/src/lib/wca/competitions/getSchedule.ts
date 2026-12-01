import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { fetchWithManagerAccess } from "@/lib/wca/competitions/fetchWithManagerAccess";

import { cacheLife } from "next/cache";
import { cache } from "react";

async function getPublicSchedule(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v0/competitions/{competitionId}/schedule", {
    params: { path: { competitionId } },
  });
}

const getManagedSchedule = cache(
  async (competitionId: string, authToken: string) =>
    serializableServerClientWithToken(authToken).GET(
      "/v0/competitions/{competitionId}/schedule",
      { params: { path: { competitionId } } },
    ),
);

export async function getSchedule(competitionId: string) {
  return fetchWithManagerAccess(
    competitionId,
    () => getPublicSchedule(competitionId),
    (authToken) => getManagedSchedule(competitionId, authToken),
  );
}
