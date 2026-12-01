import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { fetchWithManagerAccess } from "@/lib/wca/competitions/fetchWithManagerAccess";

import { cacheLife } from "next/cache";
import { cache } from "react";

async function getPublicTabs(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v0/competitions/{competitionId}/tabs", {
    params: { path: { competitionId } },
  });
}

const getManagedTabs = cache(async (competitionId: string, authToken: string) =>
  serializableServerClientWithToken(authToken).GET(
    "/v0/competitions/{competitionId}/tabs",
    { params: { path: { competitionId } } },
  ),
);

export async function getTabs(competitionId: string) {
  return fetchWithManagerAccess(
    competitionId,
    () => getPublicTabs(competitionId),
    (authToken) => getManagedTabs(competitionId, authToken),
  );
}
