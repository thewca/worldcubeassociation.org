import { DateTime } from "luxon";
import { CUBING_CHINA_TIME_ZONE } from "./cubingChinaCompetitions";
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

function getCubingChinaStatus(
  competition: LiveCompetition,
  now: DateTime,
): keyof LiveCompetitionGroups {
  const start = DateTime.fromISO(competition.start_date, {
    zone: CUBING_CHINA_TIME_ZONE,
  });
  const end = DateTime.fromISO(competition.end_date, {
    zone: CUBING_CHINA_TIME_ZONE,
  });

  if (start > now) return "upcoming";
  if (end.plus({ days: 1 }) <= now) return "past";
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
  cubingChinaCompetitions: LiveCompetition[],
  now: DateTime,
): LiveCompetitionGroups {
  const integratedIds = new Set(
    Object.values(integratedCompetitions).flatMap((group) =>
      group.map(({ id }) => id),
    ),
  );
  const cubingChinaByStatus = Object.groupBy(
    cubingChinaCompetitions.filter(({ id }) => !integratedIds.has(id)),
    (competition) => getCubingChinaStatus(competition, now),
  );
  // An old WCA Live import can still exist after a competition changes software.
  const preferredIds = new Set([
    ...integratedIds,
    ...cubingChinaCompetitions.map(({ id }) => id),
  ]);
  const legacyByStatus = Object.groupBy(
    legacyWCALiveCompetitions.filter(({ wcaId }) => !preferredIds.has(wcaId)),
    (competition) => getWcaLiveStatus(competition, now),
  );

  return {
    upcoming: [
      ...integratedCompetitions.upcoming,
      ...(cubingChinaByStatus.upcoming ?? []),
      ...(legacyByStatus.upcoming ?? []).map(toLiveCompetition),
    ].toSorted(compareDates),
    in_progress: [
      ...integratedCompetitions.in_progress,
      ...(cubingChinaByStatus.in_progress ?? []),
      ...(legacyByStatus.in_progress ?? []).map(toLiveCompetition),
    ].toSorted(compareDates),
    past: [
      ...integratedCompetitions.past,
      ...(cubingChinaByStatus.past ?? []),
      ...(legacyByStatus.past ?? []).map(toLiveCompetition),
    ].toSorted((a, b) => compareDates(b, a)),
  };
}
