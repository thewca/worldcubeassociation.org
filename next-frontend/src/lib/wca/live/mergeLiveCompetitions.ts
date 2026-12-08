import { DateTime } from "luxon";
import { toLiveCompetition, type LiveCompetition } from "./liveCompetition";
import type { WcaLiveCompetition } from "./wcaLiveCompetitions";

type LiveCompetitionGroups = Record<
  "upcoming" | "in_progress" | "past",
  LiveCompetition[]
>;

// WCA Live keeps competitions in progress one hour either side of the venue schedule.
const SCHEDULE_BUFFER_HOURS = 1;

function getWcaLiveStatus(
  competition: WcaLiveCompetition,
  now: DateTime,
): keyof LiveCompetitionGroups {
  const start = DateTime.fromISO(competition.startTime);
  const end = DateTime.fromISO(competition.endTime);

  if (start > now.plus({ hours: SCHEDULE_BUFFER_HOURS })) return "upcoming";
  if (end < now.minus({ hours: SCHEDULE_BUFFER_HOURS })) return "past";
  return "in_progress";
}

function compareDates(a: LiveCompetition, b: LiveCompetition) {
  return (
    a.start_date.localeCompare(b.start_date) ||
    a.end_date.localeCompare(b.end_date) ||
    a.name.localeCompare(b.name)
  );
}

export function mergeLiveCompetitions(
  integratedCompetitions: LiveCompetitionGroups,
  legacyWCALiveCompetitions: WcaLiveCompetition[],
  now: DateTime,
): LiveCompetitionGroups {
  const integratedIds = new Set(
    Object.values(integratedCompetitions).flatMap((group) =>
      group.map(({ id }) => id),
    ),
  );
  // An old WCA Live import can still exist after switching to Integrated Live Results.
  const legacyByStatus = Object.groupBy(
    legacyWCALiveCompetitions.filter(({ wcaId }) => !integratedIds.has(wcaId)),
    (competition) => getWcaLiveStatus(competition, now),
  );

  return {
    upcoming: [
      ...integratedCompetitions.upcoming,
      ...(legacyByStatus.upcoming ?? []).map(toLiveCompetition),
    ].toSorted(compareDates),
    in_progress: [
      ...integratedCompetitions.in_progress,
      ...(legacyByStatus.in_progress ?? []).map(toLiveCompetition),
    ].toSorted(compareDates),
    past: [
      ...integratedCompetitions.past,
      ...(legacyByStatus.past ?? []).map(toLiveCompetition),
    ].toSorted((a, b) => compareDates(b, a)),
  };
}
