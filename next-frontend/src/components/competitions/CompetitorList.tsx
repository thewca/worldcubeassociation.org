import TabCompetitors from "@/components/competitions/TabCompetitors";
import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import { hasPassed, hasPassedEndOfDay } from "@/lib/wca/dates";
import OpenapiError from "@/components/ui/openapiError";
import { getT } from "@/lib/i18n/get18n";
import getPermissions from "@/lib/wca/permissions.server";
import { Button, Link } from "@chakra-ui/react";
import { Suspense } from "react";
import { connection } from "next/server";

export default async function CompetitorList({
  competitionId,
  isLiveResultsView = false,
}: {
  competitionId: string;
  isLiveResultsView?: boolean;
}) {
  const { t } = await getT();

  const {
    data: competitionInfo,
    error,
    response,
  } = await getCompetitionInfo(competitionId);

  if (error) {
    return <OpenapiError response={response} t={t} />;
  }

  await connection();
  // The route selects profile or ILR links; dates only control on-the-spot registration.
  const isOngoing =
    hasPassed(competitionInfo.start_date) &&
    !hasPassedEndOfDay(competitionInfo.end_date);

  return (
    <TabCompetitors
      id={competitionId}
      eventIds={competitionInfo.events.event_ids}
      isLiveResultsView={isLiveResultsView}
      addOnTheSpotSlot={
        isOngoing && (
          <Suspense fallback={null}>
            <AddOnTheSpotButton competitionId={competitionId} />
          </Suspense>
        )
      }
    />
  );
}

// Reading the permissions reaches the session, so it stays behind its own boundary rather than
//   holding up the competitor list.
async function AddOnTheSpotButton({
  competitionId,
}: {
  competitionId: string;
}) {
  const permissions = await getPermissions();
  const canAdministerCompetition =
    permissions?.canAdministerCompetition(competitionId);

  if (!canAdministerCompetition) return null;

  const { t } = await getT();

  return (
    <Button asChild alignSelf="flex-end" mb={2}>
      <Link href={`/competitions/${competitionId}/registrations/add`}>
        {t("registrations.add.add_on_the_spot")}
      </Link>
    </Button>
  );
}
