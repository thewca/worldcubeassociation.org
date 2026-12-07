export const WCA_LIVE_ORIGIN = "https://live.worldcubeassociation.org";
const REQUEST_TIMEOUT_MS = 5_000;

const COMPETITIONS_QUERY = `
  query Competitions($from: Date, $filter: String, $limit: Int) {
    competitions(from: $from, filter: $filter, limit: $limit) {
      id
      wcaId
      name
      startDate
      endDate
      startTime
      endTime
      venues { country { iso2 } }
    }
  }
`;

export type WcaLiveCompetition = {
  id: string;
  wcaId: string;
  name: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  venues: { country: { iso2: string } }[];
};

export async function fetchWcaLiveCompetitions(variables: {
  from?: string;
  filter?: string;
  limit?: number;
}): Promise<WcaLiveCompetition[]> {
  const url = new URL("/api", WCA_LIVE_ORIGIN);
  url.search = new URLSearchParams({
    query: COMPETITIONS_QUERY,
    variables: JSON.stringify(variables),
  }).toString();

  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`WCA Live returned HTTP ${response.status}`);
  }

  const result: {
    data?: { competitions: WcaLiveCompetition[] } | null;
    errors?: { message: string }[];
  } = await response.json();

  if (!Array.isArray(result.data?.competitions)) {
    throw new Error(
      result.errors?.[0]?.message ?? "WCA Live did not return competitions",
    );
  }

  return result.data.competitions;
}
