import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { getSession } from "@/auth";

import { cacheLife } from "next/cache";
import { cache } from "react";

async function getPublicCompetitionInfo(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v1/competitions/{competitionId}", {
    params: { path: { competitionId } },
  });
}

// Never put this in the shared remote cache: the response depends on who is asking.
const getManagedCompetitionInfo = cache(
  async (competitionId: string, authToken: string) =>
    serializableServerClientWithToken(authToken).GET(
      "/v1/competitions/{competitionId}",
      { params: { path: { competitionId } } },
    ),
);

// The API answers 404 for unannounced competitions unless the token belongs to
//   someone who manages them, so organizers and Delegates need a second, personal fetch.
export async function getCompetitionInfo(competitionId: string) {
  const publicInfo = await getPublicCompetitionInfo(competitionId);

  if (publicInfo.response.status !== 404) return publicInfo;

  const session = await getSession();

  if (!session) return publicInfo;

  return getManagedCompetitionInfo(competitionId, session.accessToken);
}
