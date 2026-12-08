import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import { SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { getT } from "@/lib/i18n/get18n";
import {
  AdditionalInformationCard,
  InfoCard,
  RegistrationCard,
} from "@/components/competitions/Cards";
import OrganizationTeamCard from "@/components/competitions/OrganizerCard";
import OpenapiError from "@/components/ui/openapiError";
import { getSession } from "@/auth";
import { hasNotPassed, hasPassed, hasPassedEndOfDay } from "@/lib/wca/dates";
import { connection } from "next/server";
import { serverClientWithToken } from "@/lib/wca/wcaAPI";
import LegacyHashRedirect from "./LegacyHashRedirect";

export default async function CompetitionOverView({
  params,
}: {
  params: Promise<{ competitionId: string }>;
}) {
  const { competitionId } = await params;

  return <GeneralPage competitionId={competitionId} />;
}

async function GeneralPage({ competitionId }: { competitionId: string }) {
  const { t } = await getT();
  const {
    data: competitionInfo,
    error,
    response,
  } = await getCompetitionInfo(competitionId);

  if (error) return <OpenapiError t={t} response={response} />;

  if (!competitionInfo) {
    return <Text>{t("competitions.registration_v2.errors.-1000")}</Text>;
  }

  await connection();
  const registrationInfo = competitionInfo.registration_info;
  const registrationStatus = hasPassedEndOfDay(competitionInfo.end_date)
    ? "completed"
    : hasNotPassed(registrationInfo.opens_at)
      ? "upcoming"
      : hasPassed(registrationInfo.closes_at)
        ? "closed"
        : "open";

  const session = await getSession();
  const bookmarkRequest =
    session &&
    (await serverClientWithToken(session.accessToken).GET(
      "/v1/competitions/{competitionId}/bookmark",
      { params: { path: { competitionId } } },
    ));

  return (
    // Two columns only from `lg`: at `md` the tab sidebar appears and takes 3xs of the
    //   row, which leaves each of two columns narrower than the cards in them.
    <SimpleGrid gap="8" columns={{ base: 1, lg: 2 }}>
      <LegacyHashRedirect
        competitionId={competitionId}
        tabs={competitionInfo.tabs}
      />
      <VStack gap="8" alignItems="stretch">
        <InfoCard
          competitionInfo={competitionInfo}
          bookmark={bookmarkRequest?.data}
          userId={session?.user.wcaUserId}
          registrationStatus={registrationStatus}
          t={t}
        />
        <RegistrationCard competitionInfo={competitionInfo} />
      </VStack>
      <VStack gap="8" alignItems="stretch">
        <AdditionalInformationCard competitionInfo={competitionInfo} />
        <OrganizationTeamCard competitionInfo={competitionInfo} />
      </VStack>
    </SimpleGrid>
  );
}
