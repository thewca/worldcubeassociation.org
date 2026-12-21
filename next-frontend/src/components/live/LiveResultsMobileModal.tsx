import {
  Avatar,
  Box,
  Button,
  Center,
  CloseButton,
  Dialog,
  HStack,
  Link,
  SimpleGrid,
  Spacer,
  Text,
  VisuallyHidden,
  VStack,
  Wrap,
} from "@chakra-ui/react";
import { route } from "nextjs-routes";
import React, { RefObject, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import { LuChevronRight, LuShare2 } from "react-icons/lu";
import { formatAttemptResult, SKIPPED_VALUE } from "@/lib/wca/wcif/attempts";
import { CompetitorWithResults } from "@/lib/live/mergeAndOrderResults";
import { statColumnsForFormat } from "@/lib/live/statColumnsForFormat";
import {
  orderedRecordHighlights,
  RecordHighlight,
} from "@/lib/live/recordHighlights";
import { trimmedAttemptIndexes } from "@/lib/live/trimmedAttemptIndexes";
import { Format } from "@/lib/wca/data/formats";
import { LiveResult } from "@/types/live";
import EventIcon from "@/components/EventIcon";
import WcaFlag from "@/components/WcaFlag";
import WcaLogoIcon from "@/components/icons/WcaLogoIcon";
import { countryName } from "@/components/CountryMap";
import { toaster } from "@/components/ui/toaster";
import { toAvatarName } from "@/lib/utils";
import { recordTagBadge } from "@/lib/wca/recordTags";
import { RecordBadge } from "@/components/results/TableCells";
import { TFunction } from "i18next";

// Gold, silver and bronze, indexed by position - 1.
const PODIUM_PALETTES = ["yellow", "wcaWhite", "orange"] as const;

const recordName = (record: RecordHighlight, t: TFunction) =>
  t(`competitions.live.results.share_card.records.${record.tag.toLowerCase()}`);

export default function LiveResultsMobileModal({
  selected,
  onClose,
  competitionId,
  eventId,
  roundName,
  isFinalRound,
  format,
  t,
}: {
  selected?: { competitor: CompetitorWithResults; result: LiveResult };
  onClose: () => void;
  competitionId: string;
  eventId: string;
  roundName: string;
  isFinalRound: boolean;
  format: Format;
  t: TFunction;
}) {
  const shareButtonRef = useRef<HTMLButtonElement>(null);

  const onOpenChange = ({ open }: { open: boolean }) => {
    if (!open) onClose();
  };

  return (
    <Dialog.Root
      open={selected !== undefined}
      onOpenChange={onOpenChange}
      placement="center"
      lazyMount
      // By default the dialog focuses the round link, and its focus ring would end up in the
      //   shared image. The share button is outside the image.
      initialFocusEl={() => shareButtonRef.current}
    >
      <Dialog.Backdrop />
      <Dialog.Positioner>
        {/* The card draws its own surface, so that the exported image has its border and corners. */}
        <Dialog.Content bg="transparent" shadow="none">
          {selected && (
            <ResultShareCard
              competitor={selected.competitor}
              result={selected.result}
              competitionId={competitionId}
              eventId={eventId}
              roundName={roundName}
              isFinalRound={isFinalRound}
              format={format}
              shareButtonRef={shareButtonRef}
              t={t}
            />
          )}
          <Dialog.CloseTrigger asChild>
            <CloseButton size="sm" />
          </Dialog.CloseTrigger>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
}

function ResultShareCard({
  competitor,
  result,
  competitionId,
  eventId,
  roundName,
  isFinalRound,
  format,
  shareButtonRef,
  t,
}: {
  competitor: CompetitorWithResults;
  result: LiveResult;
  competitionId: string;
  eventId: string;
  roundName: string;
  isFinalRound: boolean;
  format: Format;
  shareButtonRef: RefObject<HTMLButtonElement | null>;
  t: TFunction;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shareRowRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);

  const records = orderedRecordHighlights(result);
  const [topRecord, ...otherRecords] = records;

  const region = countryName(competitor.country_iso2, t);
  const position = competitor.global_pos;
  const podiumPalette =
    isFinalRound && position ? PODIUM_PALETTES[position - 1] : undefined;

  // Single first, then the average or mean, whatever the format sorts by.
  const stats = statColumnsForFormat(format).toSorted(
    (a, b) => Number(a.field !== "best") - Number(b.field !== "best"),
  );
  const statLabel = (statistic: RecordHighlight["statistic"]) => {
    const field = statistic === "single" ? "best" : "average";
    const stat = stats.find((s) => s.field === field);
    return stat ? t(stat.i18nKey) : "";
  };

  const attemptResults = result.attempts
    .map((a) => a.value)
    .filter((value) => value !== SKIPPED_VALUE);
  const trimmedIndexes = trimmedAttemptIndexes(attemptResults, format);

  const competitorResultsHref = route({
    pathname: "/competitions/[competitionId]/live/competitors/[registrationId]",
    query: { competitionId, registrationId: competitor.id.toString() },
  });

  const shareCard = async () => {
    // The button only renders inside the card, so both refs are set by the time it's clicked.
    if (!cardRef.current || !shareRowRef.current) return;

    setIsSharing(true);
    try {
      const blob = await toBlob(cardRef.current, {
        pixelRatio: 2,
        // Leaving the share row out keeps the card's height, so crop the space it took.
        height: cardRef.current.offsetHeight - shareRowRef.current.offsetHeight,
        // The share button has no place in the shared image.
        filter: (node) => node !== shareRowRef.current,
      });
      if (!blob) throw new Error("html-to-image returned no image");

      const file = new File([blob], `${competitor.name} - ${eventId}.png`, {
        type: "image/png",
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: competitor.name });
      } else {
        // Desktop browsers mostly can't share files: save the image instead.
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      // Closing the share sheet without picking an app rejects with an AbortError.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toaster.create({
          id: "live-result-share-failed",
          type: "error",
          description: t("competitions.live.results.share_card.share_failed"),
        });
      }
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Box
      ref={cardRef}
      bg="bg.panel"
      rounded="l3"
      shadow="lg"
      overflow="hidden"
      colorPalette={topRecord?.badge.color}
      borderWidth={topRecord ? "2px" : "1px"}
      borderColor={topRecord ? "colorPalette.solid" : "border"}
    >
      {/* `pe` leaves room for the dialog's close button, which sits over this corner. */}
      <HStack align="start" gap="3" px="5" pt="5" pb="4" pe="14">
        <VStack align="start" gap="1" flex="1">
          <HStack gap="2" color="fg.muted" fontSize="sm">
            <EventIcon eventId={eventId} t={t} />
            <Text>{t(`events.${eventId}`)}</Text>
          </HStack>
          <Link
            href={competitorResultsHref}
            fontSize="lg"
            fontWeight="medium"
            colorPalette="blue"
          >
            {roundName}
            <LuChevronRight />
          </Link>
        </VStack>
        {position && (
          <Center
            boxSize="11"
            flexShrink="0"
            rounded="md"
            colorPalette={podiumPalette ?? "gray"}
            bg={podiumPalette ? "colorPalette.solid" : undefined}
            color={podiumPalette ? "colorPalette.contrast" : "fg"}
            borderWidth={podiumPalette ? undefined : "1px"}
            fontSize="xl"
            fontWeight="bold"
          >
            <VisuallyHidden>
              {t("competitions.live.results.share_card.position")}
            </VisuallyHidden>
            {position}
          </Center>
        )}
      </HStack>

      {topRecord && (
        <RecordBanner
          record={topRecord}
          name={recordName(topRecord, t)}
          detail={
            topRecord.badge.label === "NR"
              ? t("competitions.live.results.share_card.record_with_region", {
                  statistic: statLabel(topRecord.statistic),
                  region,
                })
              : statLabel(topRecord.statistic)
          }
          value={formatAttemptResult(topRecord.value, eventId)}
        />
      )}
      {otherRecords.map((record) => (
        <HStack
          key={record.statistic}
          colorPalette={record.badge.color}
          bg="colorPalette.subtle"
          color="colorPalette.fg"
          borderTopWidth="1px"
          borderColor="colorPalette.muted"
          px="5"
          py="2"
          gap="3"
          fontSize="sm"
        >
          <RecordBadge badge={record.badge} />
          <Text fontWeight="medium">{recordName(record, t)}</Text>
          <Text>{statLabel(record.statistic)}</Text>
          <Spacer />
          <Text fontWeight="bold">
            {formatAttemptResult(record.value, eventId)}
          </Text>
        </HStack>
      ))}

      <SimpleGrid
        columns={stats.length}
        borderBlockWidth="1px"
        borderColor="border"
      >
        {stats.map((stat, index) => {
          const badge = recordTagBadge(result[stat.recordTagField]);
          return (
            <VStack
              key={stat.field}
              align="start"
              gap="1"
              px="5"
              py="4"
              borderStartWidth={index > 0 ? "1px" : undefined}
              borderColor="border"
            >
              <Text fontSize="sm" color="fg.muted">
                {t(stat.i18nKey)}
              </Text>
              <Text
                fontSize="2xl"
                fontWeight={badge ? "bold" : "medium"}
                colorPalette={badge?.color}
                color={badge ? "colorPalette.fg" : "fg"}
              >
                {formatAttemptResult(result[stat.field], eventId)}
              </Text>
            </VStack>
          );
        })}
      </SimpleGrid>

      <VStack align="stretch" gap="2" px="5" py="4">
        <HStack fontSize="sm" color="fg.muted">
          <Text>{t("competitions.live.results.attempts")}</Text>
          <Spacer />
          {trimmedIndexes.size > 0 && (
            <Text fontSize="xs">
              {t("competitions.live.results.share_card.not_counted")}
            </Text>
          )}
        </HStack>
        <Wrap gap="2">
          {attemptResults.map((attemptResult, index) => {
            const formatted = formatAttemptResult(attemptResult, eventId);
            return trimmedIndexes.has(index) ? (
              <Box
                key={index}
                px="2"
                py="1"
                rounded="sm"
                borderWidth="1px"
                borderStyle="dashed"
                borderColor="border.emphasized"
                color="fg.muted"
              >
                ({formatted})
              </Box>
            ) : (
              <Box key={index} px="2" py="1" rounded="sm" bg="bg.muted">
                {formatted}
              </Box>
            );
          })}
        </Wrap>
      </VStack>

      <HStack gap="3" px="5" py="4" bg="bg.subtle" borderTopWidth="1px">
        <Avatar.Root size="lg" colorPalette="gray">
          {/* TODO: show the competitor's WCA profile picture once the live competitors API
                returns it. It needs backend changes: `LiveCompetitor` has no avatar field yet. */}
          <Avatar.Fallback name={toAvatarName(competitor.name)} />
        </Avatar.Root>
        <VStack align="start" gap="0" flex="1">
          <Dialog.Title fontSize="md">{competitor.name}</Dialog.Title>
          <HStack gap="1.5" fontSize="sm" color="fg.muted">
            <WcaFlag code={competitor.country_iso2} size="sm" />
            <Text>{region}</Text>
          </HStack>
        </VStack>
        <WcaLogoIcon boxSize="9" />
      </HStack>

      <Box ref={shareRowRef} p="4" borderTopWidth="1px">
        <Button
          ref={shareButtonRef}
          w="full"
          variant="outline"
          colorPalette="gray"
          loading={isSharing}
          onClick={shareCard}
        >
          <LuShare2 />
          {t("competitions.live.results.share_card.share")}
        </Button>
      </Box>
    </Box>
  );
}

function RecordBanner({
  record,
  name,
  detail,
  value,
}: {
  record: RecordHighlight;
  name: string;
  detail: string;
  value: string;
}) {
  // A personal best is worth celebrating, but quieter than an official record.
  const isPersonal = record.badge.label === "PR";

  return (
    <HStack
      colorPalette={record.badge.color}
      bg={isPersonal ? "colorPalette.subtle" : "colorPalette.solid"}
      color={isPersonal ? "colorPalette.fg" : "colorPalette.contrast"}
      px="5"
      py="3"
      gap="3"
    >
      <Center
        boxSize="10"
        flexShrink="0"
        rounded="sm"
        // The inverse of the banner around it, so the code stands out in light and dark mode.
        bg={isPersonal ? "colorPalette.solid" : "colorPalette.contrast"}
        color={isPersonal ? "colorPalette.contrast" : "colorPalette.solid"}
        fontWeight="bold"
      >
        {record.badge.label}
      </Center>
      <VStack align="start" gap="0" flex="1">
        <Text fontWeight="medium">{name}</Text>
        <Text fontSize="xs">{detail}</Text>
      </VStack>
      <Text fontSize="xl" fontWeight="bold">
        {value}
      </Text>
    </HStack>
  );
}
