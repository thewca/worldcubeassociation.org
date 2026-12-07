import { Alert, HStack, Heading, Tabs, Text, VStack } from "@chakra-ui/react";
import { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getT } from "@/lib/i18n/get18n";
import { getLiveCompetitions } from "@/lib/wca/live/getLiveCompetitions";
import Loading from "@/components/ui/loading";
import LiveCompetitionsTable from "./LiveCompetitionsTable";
import LiveCompetitionSearch from "./LiveCompetitionSearch";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("competitions.live.title"),
  };
}

async function LiveCompetitionsDirectory() {
  await connection();
  const { t, lng } = await getT();

  const {
    upcoming,
    in_progress,
    past,
    cubingChinaCompetitions,
    hasLoadingError,
  } = await getLiveCompetitions();

  const hasUpcoming = upcoming.length > 0;
  const hasInProgress = in_progress.length > 0;
  const hasPast = past.length > 0;
  const defaultTab = hasInProgress ? "in_progress" : "upcoming";

  return (
    <VStack align="stretch" gap="4" width="full">
      <HStack justifyContent="space-between" wrap="wrap" gap="4">
        <Heading textStyle="h1">{t("competitions.live.title")}</Heading>
        <LiveCompetitionSearch
          cubingChinaCompetitions={cubingChinaCompetitions}
        />
      </HStack>
      {hasLoadingError && (
        <Alert.Root status="warning">
          <Alert.Indicator />
          <Alert.Title>
            {t("errors.next_frontend.load_error.results")}
          </Alert.Title>
        </Alert.Root>
      )}
      <Tabs.Root defaultValue={defaultTab} variant="enclosed" fitted lazyMount>
        <Tabs.List>
          <Tabs.Trigger value="upcoming">
            {t("competitions.live.overview.upcoming")}
          </Tabs.Trigger>
          {hasInProgress && (
            <Tabs.Trigger value="in_progress">
              {t("competitions.live.overview.in_progress")}
            </Tabs.Trigger>
          )}
          {hasPast && (
            <Tabs.Trigger value="past">
              {t("competitions.live.overview.past_month")}
            </Tabs.Trigger>
          )}
        </Tabs.List>
        <Tabs.Content value="upcoming">
          {hasUpcoming ? (
            <LiveCompetitionsTable competitions={upcoming} t={t} lng={lng} />
          ) : (
            <Text>{t("competitions.live.overview.no_upcoming")}</Text>
          )}
        </Tabs.Content>
        <Tabs.Content value="in_progress">
          <LiveCompetitionsTable competitions={in_progress} t={t} lng={lng} />
        </Tabs.Content>
        <Tabs.Content value="past">
          <LiveCompetitionsTable competitions={past} t={t} lng={lng} />
        </Tabs.Content>
      </Tabs.Root>
    </VStack>
  );
}

export default function LiveCompetitionsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LiveCompetitionsDirectory />
    </Suspense>
  );
}
