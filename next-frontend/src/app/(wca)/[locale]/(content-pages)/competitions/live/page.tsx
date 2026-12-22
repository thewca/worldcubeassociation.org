import {
  Button,
  HStack,
  Heading,
  Icon,
  Link as ChakraLink,
  Tabs,
  Text,
  VStack,
} from "@chakra-ui/react";
import { Metadata } from "next";
import { connection } from "next/server";
import { LuExternalLink } from "react-icons/lu";
import { getT } from "@/lib/i18n/get18n";
import { getLiveCompetitions } from "@/lib/wca/live/getLiveCompetitions";
import { getLiveRecords } from "@/lib/wca/live/getLiveRecords";
import OpenapiError from "@/components/ui/openapiError";
import getPermissions from "@/lib/wca/permissions.server";
import LiveCompetitionsTable from "./LiveCompetitionsTable";
import LiveCompetitionSearch from "./LiveCompetitionSearch";
import LiveRecordsTable from "./LiveRecordsTable";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();

  return {
    title: t("competitions.live.title"),
  };
}

export default async function LiveCompetitionsPage() {
  // Luxon reads the current time while parsing dates, which is not allowed during prerendering
  await connection();
  const { t, lng } = await getT();

  const [
    {
      data: liveCompetitions,
      error: competitionsError,
      response: competitionsResponse,
    },
    { data: liveRecords, error: recordsError, response: recordsResponse },
    permissions,
  ] = await Promise.all([
    getLiveCompetitions(),
    getLiveRecords(),
    getPermissions(),
  ]);

  if (competitionsError)
    return <OpenapiError response={competitionsResponse} t={t} />;

  const { upcoming, in_progress, past } = liveCompetitions;

  const hasUpcoming = upcoming.length > 0;
  const hasInProgress = in_progress.length > 0;
  const hasPast = past.length > 0;
  const defaultTab = hasInProgress ? "in_progress" : "upcoming";

  return (
    <VStack align="stretch" gap="4" width="full">
      <HStack justifyContent="space-between" wrap="wrap" gap="4">
        <Heading textStyle="h1">{t("competitions.live.title")}</Heading>
        <HStack gap="4" wrap="wrap">
          {permissions?.canAdministerAnyCompetition() && (
            <Button asChild variant="outline">
              <ChakraLink
                href="https://live.worldcubeassociation.org/my-competitions"
                target="_blank"
                rel="noopener noreferrer"
                unstyled
              >
                {t("competitions.live.overview.import_to_wca_live")}
                <Icon size="xs" aria-hidden asChild>
                  <LuExternalLink />
                </Icon>
              </ChakraLink>
            </Button>
          )}
          <LiveCompetitionSearch />
        </HStack>
      </HStack>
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
      <Heading textStyle="h2">
        {t("competitions.live.overview.recent_records")}
      </Heading>
      {recordsError ? (
        <OpenapiError response={recordsResponse} t={t} />
      ) : liveRecords.length > 0 ? (
        <LiveRecordsTable records={liveRecords} t={t} />
      ) : (
        <Text>{t("competitions.live.overview.no_recent_records")}</Text>
      )}
    </VStack>
  );
}
