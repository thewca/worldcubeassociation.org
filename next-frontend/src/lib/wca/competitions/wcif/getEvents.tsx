import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { fetchWithManagerAccess } from "@/lib/wca/competitions/fetchWithManagerAccess";

import { cacheLife } from "next/cache";
import { cache } from "react";

async function getPublicEvents(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v0/competitions/{competitionId}/events", {
    params: { path: { competitionId }, query: { wcif_version: "latest" } },
  });
}

const getManagedEvents = cache(
  async (competitionId: string, authToken: string) =>
    serializableServerClientWithToken(authToken).GET(
      "/v0/competitions/{competitionId}/events",
      {
        params: { path: { competitionId }, query: { wcif_version: "latest" } },
      },
    ),
);

export async function getEvents(competitionId: string) {
  return fetchWithManagerAccess(
    competitionId,
    () => getPublicEvents(competitionId),
    (authToken) => getManagedEvents(competitionId, authToken),
  );
}
