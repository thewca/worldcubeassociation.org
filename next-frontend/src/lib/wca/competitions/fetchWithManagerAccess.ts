import { getSession } from "@/auth";
import { getCompetitionPermissions } from "@/lib/wca/permissions.server";

// The API answers 404 for unannounced competitions unless the token belongs to someone who
//   manages them, so organizers and Delegates need a personal fetch. That one must never go
//   into the shared remote cache, because its response depends on who is asking.
export async function fetchWithManagerAccess<T>(
  competitionId: string,
  publicFetch: () => Promise<T>,
  managerFetch: (authToken: string) => Promise<T>,
) {
  const [session, competitionPermissions] = await Promise.all([
    getSession(),
    getCompetitionPermissions(competitionId),
  ]);

  if (!session || !competitionPermissions?.can_manage_competition) {
    return publicFetch();
  }

  return managerFetch(session.accessToken);
}
