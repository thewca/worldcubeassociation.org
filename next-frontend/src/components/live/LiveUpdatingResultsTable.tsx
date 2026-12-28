"use client";

import LiveResultsTable from "@/components/live/LiveResultsTable";
import {
  HStack,
  Spacer,
  IconButton,
  Switch,
  VStack,
  Link,
  Box,
} from "@chakra-ui/react";
import ConnectionPulse from "@/components/live/ConnectionPulse";
import { useLiveResults } from "@/providers/LiveResultProvider";
import PendingResultsTable from "@/components/live/PendingResultsTable";
import { parseActivityCode } from "@/lib/wca/wcif/rounds";
import { useState } from "react";
import AddPersonModal from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/AddPerson";
import BulkQuitButton from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/BulkQuitButton";
import {
  LuCheckCheck,
  LuEye,
  LuPencil,
  LuGalleryVertical,
  LuChartLine,
} from "react-icons/lu";
import NextLink from "next/link";
import ResultsProjector from "@/components/live/ResultsProjector";
import { route } from "nextjs-routes";
import { useAllRoundsInfo, useRoundInfo } from "@/providers/RoundInfoProvider";
import { Tooltip } from "@/components/ui/tooltip";
import { InfoTip } from "@/components/ui/toggle-tip";
import RoundLimits from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/rounds/[roundId]/admin/RoundLimits";
import { useT } from "@/lib/i18n/useI18n";
import { forecastViewSupported } from "@/lib/live/forecastviewSupported";
import { PageHeader } from "@/components/competitions/PageContent";

export default function LiveUpdatingResultsTable({
  competitionId,
  title,
  isAdminView = false,
  showEmpty = true,
  isLinkedRound = false,
  canManage = false,
}: {
  competitionId: string;
  title: string;
  isAdminView?: boolean;
  showEmpty?: boolean;
  isLinkedRound?: boolean;
  canManage?: boolean;
}) {
  const { t } = useT();

  const [showLinkedRoundsView, setShowLinkedRoundsView] =
    useState(isLinkedRound);
  const [inProjectorMode, setInProjectorMode] = useState(false);
  const [forecastView, setForecastView] = useState(false);

  const {
    connectionState,
    liveResultsByRegistrationId,
    pendingLiveResults,
    competitors,
    pendingQuitCompetitors,
  } = useLiveResults();

  const round = useRoundInfo();
  const { rounds } = useAllRoundsInfo();

  const { id: roundWcifId, format: formatId, state } = round;

  const { eventId } = parseActivityCode(roundWcifId);

  const roundFinished = state === "locked";
  const hasEnteredResults = Object.values(liveResultsByRegistrationId)
    .flat()
    .some((result) => result.attempts.length > 0);

  const enableProjectorView = () => setInProjectorMode(true);
  const disableProjectorView = () => setInProjectorMode(false);

  if (inProjectorMode) {
    return (
      <ResultsProjector
        competitors={competitors}
        results={liveResultsByRegistrationId}
        disableProjectorView={disableProjectorView}
        formatId={formatId}
        eventId={eventId}
        title={title}
        isLinkedRound={isLinkedRound}
      />
    );
  }

  return (
    <VStack align="left">
      <HStack wrap="wrap">
        {!isAdminView && (
          <HStack w={{ base: "full", md: "auto" }}>
            <PageHeader title={title}>
              <InfoTip size={{ base: "xs", md: "md" }}>
                <RoundLimits />
              </InfoTip>
            </PageHeader>
          </HStack>
        )}
        {isAdminView && <ConnectionPulse connectionState={connectionState} />}
        <Spacer flex={1} hideBelow="md" />
        {!isAdminView && <ConnectionPulse connectionState={connectionState} />}
        {isLinkedRound && (
          <Switch.Root
            checked={showLinkedRoundsView}
            onCheckedChange={(e) => setShowLinkedRoundsView(e.checked)}
            colorPalette="green"
          >
            <Switch.HiddenInput />
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Switch.Label>
              {t("competitions.live.results.show_combined")}
            </Switch.Label>
          </Switch.Root>
        )}
        {!isAdminView &&
          forecastViewSupported(round, rounds, roundFinished) && (
            <Tooltip content="Forecast view" showArrow openDelay={200}>
              <Switch.Root
                checked={forecastView}
                onCheckedChange={(e) => setForecastView(e.checked)}
                colorPalette="green"
              >
                <Switch.HiddenInput />
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <Switch.Label>
                  <Box
                    hideFrom="md"
                    aria-label={t("competitions.live.results.forecast_view")}
                  >
                    <LuChartLine />
                  </Box>
                  <Box hideBelow="md">
                    {t("competitions.live.results.forecast_view")}
                  </Box>
                </Switch.Label>
              </Switch.Root>
            </Tooltip>
          )}
        {!isAdminView && (
          <Tooltip content="Projector Mode" showArrow openDelay={200}>
            <IconButton variant="outline" onClick={enableProjectorView}>
              <LuGalleryVertical />
            </IconButton>
          </Tooltip>
        )}
        {canManage && (
          <Tooltip
            content={
              isAdminView
                ? t("competitions.live.admin.results_view")
                : t("competitions.live.admin.admin_view")
            }
            showArrow
            openDelay={200}
          >
            <IconButton variant="outline">
              <Link asChild>
                {isAdminView ? (
                  <NextLink
                    href={route({
                      pathname:
                        "/competitions/[competitionId]/live/rounds/[roundId]",
                      query: { competitionId, roundId: roundWcifId },
                    })}
                  >
                    <LuEye />
                  </NextLink>
                ) : (
                  <NextLink
                    href={route({
                      pathname:
                        "/competitions/[competitionId]/live/rounds/[roundId]/admin",
                      query: { competitionId, roundId: roundWcifId },
                    })}
                  >
                    <LuPencil />
                  </NextLink>
                )}
              </Link>
            </IconButton>
          </Tooltip>
        )}
        {isAdminView && (
          <>
            <AddPersonModal
              competitionId={competitionId}
              competitors={competitors}
              roundId={roundWcifId}
              roundClosed={roundFinished}
            />
            <BulkQuitButton
              competitionId={competitionId}
              roundId={roundWcifId}
            />
            <Tooltip
              content={t("competitions.live.admin.double_check")}
              showArrow
              openDelay={200}
            >
              <IconButton variant="outline" disabled={!hasEnteredResults}>
                {hasEnteredResults ? (
                  <Link asChild>
                    <NextLink
                      href={route({
                        pathname:
                          "/competitions/[competitionId]/live/rounds/[roundId]/admin/double-check",
                        query: { competitionId, roundId: roundWcifId },
                      })}
                    >
                      <LuCheckCheck />
                    </NextLink>
                  </Link>
                ) : (
                  <LuCheckCheck />
                )}
              </IconButton>
            </Tooltip>
          </>
        )}
      </HStack>
      <PendingResultsTable
        pendingLiveResults={pendingLiveResults}
        formatId={formatId}
        eventId={eventId}
        competitors={competitors}
      />
      <LiveResultsTable
        resultsByRegistrationId={liveResultsByRegistrationId}
        roundWcifId={roundWcifId}
        formatId={formatId}
        competitionId={competitionId}
        competitors={competitors}
        pendingQuitCompetitors={pendingQuitCompetitors}
        pendingLiveResults={pendingLiveResults}
        isAdmin={isAdminView}
        showEmpty={showEmpty}
        showLinkedRoundsView={showLinkedRoundsView}
        isLinkedRound={isLinkedRound}
        forecastView={forecastView}
      />
    </VStack>
  );
}
