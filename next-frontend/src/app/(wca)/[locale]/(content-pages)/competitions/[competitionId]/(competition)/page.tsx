import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import { GridItem, SimpleGrid, Stack, Text, VStack } from "@chakra-ui/react";
import { getT } from "@/lib/i18n/get18n";
import { MarkdownFirstImage } from "@/components/MarkdownFirstImage";
import {
  AdditionalInformationCard,
  EventCard,
  InfoCard,
  RefundPolicyCard,
  RegistrationCard,
  VenueDetailsCard,
} from "@/components/competitions/Cards";
import HighlightsCard from "@/components/competitions/HighlightsCard";
import OrganizationTeamCard from "@/components/competitions/OrganizerCard";
import OpenapiError from "@/components/ui/openapiError";
import { getSession } from "@/auth";
import { serverClientWithToken } from "@/lib/wca/wcaAPI";
import { Suspense } from "react";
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
  const { t, lng } = await getT();
  const {
    data: competitionInfo,
    error,
    response,
  } = await getCompetitionInfo(competitionId);

  if (error) return <OpenapiError t={t} response={response} />;

  if (!competitionInfo) {
    return <Text>{t("competitions.registration_v2.errors.-1000")}</Text>;
  }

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
          t={t}
          lng={lng}
        />
        {competitionInfo.status === "results_posted" && (
          <Suspense>
            <HighlightsCard
              competitionId={competitionId}
              mainEventId={competitionInfo.events.main_event_id}
            />
          </Suspense>
        )}
        <RegistrationCard competitionInfo={competitionInfo} />
        <EventCard competitionInfo={competitionInfo} />
      </VStack>
      <VStack gap="8" alignItems="stretch">
        <OrganizationTeamCard competitionInfo={competitionInfo} />
        <Stack gap="8" width="100%" direction={{ base: "column", sm: "row" }}>
          <VenueDetailsCard competitionInfo={competitionInfo} />
          <MarkdownFirstImage content={competitionInfo.information} />
        </Stack>
        <RefundPolicyCard competitionInfo={competitionInfo} />
      </VStack>
      <GridItem colSpan={{ base: 1, lg: 2 }}>
        <AdditionalInformationCard competitionInfo={competitionInfo} />
      </GridItem>
    </SimpleGrid>
  );
}
