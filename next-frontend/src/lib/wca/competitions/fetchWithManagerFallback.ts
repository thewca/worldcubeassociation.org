import { getSession } from "@/auth";
import type { ResponseMetadata } from "@/lib/wca/responseMetadata";

// The API answers 404 for unannounced competitions unless the token belongs to someone who
//   manages them, so organizers and Delegates need a second, personal fetch. That one must
//   never go into the shared remote cache, because its response depends on who is asking.
export async function fetchWithManagerFallback<
  T extends { response: ResponseMetadata },
>(
  publicFetch: () => Promise<T>,
  managerFetch: (authToken: string) => Promise<T>,
) {
  const publicResult = await publicFetch();

  if (publicResult.response.status !== 404) return publicResult;

  const session = await getSession();

  if (!session) return publicResult;

  return managerFetch(session.accessToken);
}
