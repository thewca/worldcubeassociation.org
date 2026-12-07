import { DateTime } from "luxon";
import { cacheLife } from "next/cache";
import { serverClient } from "@/lib/wca/wcaAPI";
import { getCubingChinaLiveCompetitions } from "./cubingChinaCompetitions";
import { fetchWcaLiveCompetitions } from "./wcaLiveCompetitions";
import { mergeLiveCompetitions } from "./mergeLiveCompetitions";

export async function getLiveCompetitions() {
  "use cache: remote";

  const now = DateTime.utc();
  const start = now.minus({ months: 1 }).toISODate();
  const [integrated, legacy, cubingChina] = await Promise.allSettled([
    serverClient.GET("/v1/competitions/live"),
    fetchWcaLiveCompetitions({ from: start }),
    getCubingChinaLiveCompetitions(start),
  ]);

  const integratedCompetitions =
    integrated.status === "fulfilled" ? integrated.value.data : undefined;
  const legacyCompetitions = legacy.status === "fulfilled" ? legacy.value : [];
  const cubingChinaCompetitions =
    cubingChina.status === "fulfilled" ? cubingChina.value : [];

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
  if (cubingChina.status === "rejected") {
    console.error(
      "Could not load Cubing China competitions",
      cubingChina.reason,
    );
  }

  const groups = integratedCompetitions ?? {
    upcoming: [],
    in_progress: [],
    past: [],
  };

  const hasLoadingError =
    !integratedCompetitions ||
    legacy.status === "rejected" ||
    cubingChina.status === "rejected";

  // Retry partial loads sooner so a transient upstream failure does not keep showing the warning.
  if (hasLoadingError) {
    cacheLife("seconds");
  } else {
    cacheLife("minutes");
  }

  return {
    ...mergeLiveCompetitions(
      groups,
      legacyCompetitions,
      cubingChinaCompetitions,
      now,
    ),
    cubingChinaCompetitions,
    hasLoadingError,
  };
}
