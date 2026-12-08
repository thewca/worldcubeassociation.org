import {
  serializableServerClientWithToken,
  serverClient,
} from "@/lib/wca/wcaAPI";
import { fetchWithManagerFallback } from "@/lib/wca/competitions/fetchWithManagerFallback";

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

async function getLocalPreviewAcceptedRegistrationCount(competitionId: string) {
  "use cache: remote";
  cacheLife("minutes");

  const registrations = await serverClient.GET(
    "/v0/competitions/{competitionId}/registrations",
    { params: { path: { competitionId } } },
  );
  return registrations.data?.length;
}

export async function getCompetitionInfo(competitionId: string) {
  const competition = await fetchWithManagerFallback(
    () => getPublicCompetitionInfo(competitionId),
    (authToken) => getManagedCompetitionInfo(competitionId, authToken),
  );

  if (process.env.NODE_ENV !== "development" || !competition.data) {
    return competition;
  }

  // Local preview: staging may not yet serialize accepted_registration_count.
  const acceptedRegistrationCount =
    await getLocalPreviewAcceptedRegistrationCount(competitionId);
  if (acceptedRegistrationCount === undefined) return competition;

  return {
    ...competition,
    data: {
      ...competition.data,
      registration_info: {
        ...competition.data.registration_info,
        accepted_registration_count: acceptedRegistrationCount,
      },
    },
  };
}
