import { getSchedule } from "@/lib/wca/competitions/getSchedule";
import { earliestWithLongestTieBreaker } from "@/lib/wca/wcif/activities";
import LiveView from "@/components/competitions/Schedule/LiveView";
import { getT } from "@/lib/i18n/get18n";
import OpenapiError from "@/components/ui/openapiError";
import { getCompetitionPermissions } from "@/lib/wca/permissions.server";

export default async function LiveOverview({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;
  const { t } = await getT();

  const [scheduleResult, competitionPermissions] = await Promise.all([
    getSchedule(competitionId),
    getCompetitionPermissions(competitionId),
  ]);

  const {
    error: scheduleError,
    data: wcifSchedule,
    response: scheduleResponse,
  } = scheduleResult;

  if (scheduleError) {
    return <OpenapiError t={t} response={scheduleResponse} />;
  }

  const canManage = Boolean(competitionPermissions?.can_scoretake_competition);

  const eventActivitiesSorted = wcifSchedule.venues
    .flatMap((venue) => venue.rooms)
    .flatMap((room) => room.activities)
    .filter((activity) => !activity.activityCode.startsWith("other"))
    .toSorted(earliestWithLongestTieBreaker)
    .map(({ id, activityCode, startTime, endTime }) => ({
      id,
      activityCode,
      startTime,
      endTime,
    }));

  const uniqueTimeZones = [
    ...new Set(wcifSchedule.venues.map((venue) => venue.timezone)),
  ];

  return (
    <>
      <LiveView
        competitionId={competitionId}
        activities={eventActivitiesSorted}
        timeZones={uniqueTimeZones}
        canManage={canManage}
      />
    </>
  );
}
