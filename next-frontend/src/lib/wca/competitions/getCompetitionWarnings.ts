import { getSession } from "@/auth";
import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";

import { cacheLife } from "next/cache";

async function getPublicCompetitionWarnings(
  competitionId: string,
  locale: string,
) {
  "use cache: remote";
  cacheLife("minutes");

  return serverClient.GET("/v1/competitions/{competitionId}/warnings", {
    params: { path: { competitionId }, query: { locale } },
  });
}

// Warnings depend on who is asking, so signed-in requests must stay out of the shared cache.
export async function getCompetitionWarnings(
  competitionId: string,
  locale: string,
) {
  const session = await getSession();

  if (!session) return getPublicCompetitionWarnings(competitionId, locale);

  return serializableServerClientWithToken(session.accessToken).GET(
    "/v1/competitions/{competitionId}/warnings",
    { params: { path: { competitionId }, query: { locale } } },
  );
}
