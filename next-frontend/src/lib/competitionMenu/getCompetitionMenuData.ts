import { components } from "@/types/openapi";
import { connection } from "next/server";
import { getCompetitionInfo } from "../wca/competitions/getCompetitionInfo";
import {
  afterCompetitionTabs,
  beforeCompetitionTabs,
  liveTab,
} from "../wca/competitions/tabs";
import { hasPassed, hasPassedEndOfDay } from "../wca/dates";

const LIVE_RESULT_BETA = !!process.env.LIVE_RESULT_BETA;

export function competitionStatus(
  competitionInfo: Pick<
    components["schemas"]["V1CompetitionInfo"],
    "start_date" | "end_date" | "status"
  >,
) {
  // Posted results also means a competition is over even if posted on the same day
  const hasEnded =
    (hasPassedEndOfDay(competitionInfo.end_date) && !LIVE_RESULT_BETA) ||
    competitionInfo.status === "results_posted";

  const isOngoing = !hasEnded && hasPassed(competitionInfo.start_date);

  const isAwaitingResults =
    hasEnded && competitionInfo.status !== "results_posted";

  return { hasEnded, isOngoing, isAwaitingResults };
}

export const getCompetitionMenuData = async (competitionId: string) => {
  const {
    data: competitionInfo,
    error,
    response,
  } = await getCompetitionInfo(competitionId);

  if (error) {
    return { ok: false as const, response };
  }

  await connection();
  const status = competitionStatus(competitionInfo);
  const { hasEnded, isOngoing, isAwaitingResults } = status;

  const baseTabs = hasEnded
    ? afterCompetitionTabs(competitionInfo, isAwaitingResults)
    : beforeCompetitionTabs(competitionInfo);

  const tabs = isOngoing ? [...baseTabs, liveTab(competitionInfo)] : baseTabs;

  return {
    ok: true as const,
    competitionInfo,
    status,
    tabs,
    customTabs: competitionInfo.tabs.map((tab) => tab.name),
  };
};
