import { DateTime } from "luxon";
import { cacheLife } from "next/cache";
import { serverClient } from "@/lib/wca/wcaAPI";
import { fetchWcaLiveCompetitions } from "./wcaLiveCompetitions";
import { mergeLiveCompetitions } from "./mergeLiveCompetitions";

export async function getLiveCompetitions() {
  "use cache: remote";
  cacheLife("minutes");

  const now = DateTime.utc();
  const [integrated, legacy] = await Promise.allSettled([
    serverClient.GET("/v1/competitions/live"),
    fetchWcaLiveCompetitions({ from: now.minus({ months: 1 }).toISODate() }),
  ]);

  const integratedCompetitions =
    integrated.status === "fulfilled" ? integrated.value.data : undefined;
  const legacyCompetitions = legacy.status === "fulfilled" ? legacy.value : [];

  if (!integratedCompetitions) {
    console.error(
      "Could not load integrated live competitions",
      integrated.status === "rejected"
        ? integrated.reason
        : integrated.value.response,
    );
  }
  if (legacy.status === "rejected") {
    console.error("Could not load WCA Live competitions", legacy.reason);
  }

  const groups = integratedCompetitions ?? {
    upcoming: [],
    in_progress: [],
    past: [],
  };

  return {
    ...mergeLiveCompetitions(groups, legacyCompetitions, now),
    hasLoadingError: !integratedCompetitions || legacy.status === "rejected",
  };
}
