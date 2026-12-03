import { components } from "@/types/openapi";
import events from "@/lib/wca/data/events";
import { CssProperties, HStack, Link, Table, Text } from "@chakra-ui/react";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { route } from "nextjs-routes";
import NextLink from "next/link";
import {
  ATTEMPT_COLUMN_COUNT,
  AttemptsCells,
  PositionCell,
  RoundNameCell,
  personalBestColor,
  WithRecordTag,
} from "@/components/results/TableCells";
import { resultAttempts } from "@/lib/wca/results/attempts";
import {
  ByCompetitionResultsRow,
  ByPersonResultsRow,
} from "@/lib/wca/results/competitionResults";
import WcaFlag from "@/components/WcaFlag";
import { TFunction } from "i18next";
import CountryMap from "@/components/CountryMap";
import _ from "lodash";
import roundTypes from "@/lib/wca/data/roundTypes";
import { DateTime } from "luxon";
import NationalChampionshipIcon from "@/components/icons/NationalChampionshipIcon";
import { HeadToHeadRoundRows } from "./H2HRoundRows";
import { attemptColumnCount } from "@/lib/wca/competitions/h2hMatches";

// The solve columns push the row past the width of a phone, so the column that says
// whose row it is stays pinned to the left edge while the rest scrolls under it.
// Only one column is pinned: a second would need to know the first one's rendered
// width, which auto table layout decides from the content.
const STICKY_COLUMN = {
  position: "sticky" as const,
  insetStart: "0",
  // The row already paints `bg` (or the striped rung), so inheriting it keeps the
  //   pinned cell opaque without naming a colour that could drift from the row's.
  bg: "inherit",
  zIndex: "1",
};

// The ScrollArea sets `white-space: nowrap`, so an unbounded name grows the pinned
// column until it covers the screen it was pinned to make room on. The name gets a
// ceiling and ellipsizes; the full name is one tap away on the person's page.
const STICKY_NAME_WIDTH = { base: "36", md: "2xs" };

export const LEADING_COLUMN_COUNT = 4;

export function ResultsTable({
  results,
  eventId,
  rankingMode,
  t,
  isAdmin = false,
  variant = "round",
  solveTextAlign = "center",
  showLinkedRoundsView = false,
}: {
  results: (components["schemas"]["V1RoundResult"] &
    Partial<
      Pick<components["schemas"]["V1CompetitionRound"], "round_type_id">
    >)[];
  eventId: string;
  formatId: string;
  rankingMode: components["schemas"]["RankingMode"];
  t: TFunction;
  isAdmin?: boolean;
  variant?: "round" | "standings";
  solveTextAlign?: CssProperties["textAlign"];
  showLinkedRoundsView?: boolean;
}) {
  const anyAverages = results.some((r) => r.average !== 0);

  const resultsByCompetitor = showLinkedRoundsView
    ? _.values(_.groupBy(results, "wca_id"))
    : results.map((result) => [result]);

  return (
    <Table.ScrollArea rounded="md">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader textAlign="center">#</Table.ColumnHeader>
            {isAdmin && (
              <Table.ColumnHeader textAlign="center">
                {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                Edit
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader {...STICKY_COLUMN} textAlign="center">
              {t("competitions.live.results.competitor")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("common.best")}
            </Table.ColumnHeader>
            {anyAverages && (
              <Table.ColumnHeader textAlign="center">
                {t("common.average")}
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader textAlign="center">
              {t("common.user.representing")}
            </Table.ColumnHeader>
            {showLinkedRoundsView && (
              <Table.ColumnHeader textAlign="center">
                {t("competitions.results_table.round")}
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader
              colSpan={ATTEMPT_COLUMN_COUNT}
              textAlign={solveTextAlign}
            >
              {t("common.solves")}
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>

        <Table.Body>
          {resultsByCompetitor.flatMap((competitorResults) =>
            competitorResults.map((competitorResult, index) => {
              const showText = index === 0;
              const rowSpan = competitorResults.length;

              const { definedAttempts, bestResultIndex, worstResultIndex } =
                resultAttempts(competitorResult);

              return (
                <Table.Row key={competitorResult.id}>
                  {isAdmin && (
                    <Table.Cell>
                      {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                      EDIT
                    </Table.Cell>
                  )}
                  {showText && (
                    <PositionCell
                      result={competitorResult}
                      rankingMode={rankingMode}
                      variant={variant}
                      rowSpan={rowSpan}
                    />
                  )}
                  {showText && (
                    <Table.Cell {...STICKY_COLUMN} rowSpan={rowSpan}>
                      <Link
                        display="block"
                        maxWidth={STICKY_NAME_WIDTH}
                        truncate
                        href={route({
                          pathname: "/persons/[wcaId]",
                          query: { wcaId: competitorResult.wca_id },
                        })}
                      >
                        {competitorResult.name}
                      </Link>
                    </Table.Cell>
                  )}
                  <Table.Cell
                    textAlign="center"
                    fontWeight={showText ? "extrabold" : undefined}
                  >
                    <WithRecordTag
                      recordTag={competitorResult.regional_single_record}
                    >
                      {formatAttemptResult(competitorResult.best, eventId)}
                    </WithRecordTag>
                  </Table.Cell>
                  {anyAverages && (
                    <Table.Cell
                      textAlign="center"
                      fontWeight={showText ? "extrabold" : undefined}
                    >
                      <WithRecordTag
                        recordTag={competitorResult.regional_average_record}
                      >
                        {formatAttemptResult(competitorResult.average, eventId)}
                      </WithRecordTag>
                    </Table.Cell>
                  )}
                  {showText && (
                    <Table.Cell rowSpan={rowSpan}>
                      <HStack>
                        <WcaFlag
                          code={competitorResult.country_iso2}
                          size="sm"
                        />
                        <CountryMap
                          code={competitorResult.country_iso2}
                          t={t}
                        />
                      </HStack>
                    </Table.Cell>
                  )}
                  {showLinkedRoundsView && (
                    <Table.Cell>
                      {t(`rounds.${competitorResult.round_type_id}.name`)}
                    </Table.Cell>
                  )}
                  <AttemptsCells
                    attempts={definedAttempts}
                    bestResultIndex={bestResultIndex}
                    worstResultIndex={worstResultIndex}
                    eventId={eventId}
                    recordTag={competitorResult.regional_single_record}
                  />
                </Table.Row>
              );
            }),
          )}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}

export function ByPersonTable({
  results,
  t,
  isAdmin = false,
  showNationalityColumn = false,
}: {
  results: ByPersonResultsRow[];
  t: TFunction;
  isAdmin?: boolean;
  showNationalityColumn?: boolean;
}) {
  const orderedResults = _.sortBy(results, [
    (res) => events.byId[res.event_id].rank,
    (res) => roundTypes.byId[res.round_type_id].rank,
  ]);

  return (
    <Table.ScrollArea rounded="md">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            {isAdmin && (
              <Table.ColumnHeader textAlign="center">
                {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                Edit
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.event")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("competitions.results_table.round")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">#</Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("common.best")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("common.average")}
            </Table.ColumnHeader>
            {showNationalityColumn && (
              <Table.ColumnHeader textAlign="center">
                {t("common.user.representing")}
              </Table.ColumnHeader>
            )}
            <Table.ColumnHeader
              colSpan={ATTEMPT_COLUMN_COUNT}
              textAlign="center"
            >
              {t("common.solves")}
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>

        <Table.Body>
          {orderedResults.map((competitorResult, index) => {
            const eventId = competitorResult.event_id;
            const isFirstRoundOfEvent =
              index === 0 || orderedResults[index - 1].event_id !== eventId;
            const { definedAttempts, bestResultIndex, worstResultIndex } =
              resultAttempts(competitorResult);
            return (
              <Table.Row key={competitorResult.id}>
                {isAdmin && (
                  <Table.Cell>
                    {/* eslint-disable-line no-restricted-syntax -- Backoffice-only text */}
                    EDIT
                  </Table.Cell>
                )}
                <Table.Cell>
                  {isFirstRoundOfEvent && events.byId[eventId].name}
                </Table.Cell>
                <RoundNameCell
                  roundTypeId={competitorResult.round_type_id}
                  rankingMode={competitorResult.rankingMode}
                  t={t}
                />
                <PositionCell
                  result={competitorResult}
                  rankingMode={competitorResult.rankingMode}
                />
                <Table.Cell textAlign="center" fontWeight="bold">
                  <WithRecordTag
                    recordTag={competitorResult.regional_single_record}
                  >
                    {formatAttemptResult(competitorResult.best, eventId)}
                  </WithRecordTag>
                </Table.Cell>
                <Table.Cell textAlign="center" fontWeight="bold">
                  <WithRecordTag
                    recordTag={competitorResult.regional_average_record}
                  >
                    {formatAttemptResult(competitorResult.average, eventId)}
                  </WithRecordTag>
                </Table.Cell>
                {showNationalityColumn && (
                  <Table.Cell>
                    <HStack>
                      <WcaFlag code={competitorResult.country_iso2} size="sm" />
                      <CountryMap code={competitorResult.country_iso2} t={t} />
                    </HStack>
                  </Table.Cell>
                )}
                <AttemptsCells
                  attempts={definedAttempts}
                  bestResultIndex={bestResultIndex}
                  worstResultIndex={worstResultIndex}
                  eventId={eventId}
                  recordTag={competitorResult.regional_single_record}
                />
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}

const competitionStartMillis = (result: components["schemas"]["V1Result"]) =>
  DateTime.fromISO(result.competition_start_date).toMillis();

// A regional record outranks a personal best, so the record's own tag wins and "PR"
// is only shown for a result that was a personal best without being a record.
function recordOrPersonalBestTag<RecordTag extends string | null | undefined>(
  record: RecordTag,
  isPersonalBest: boolean | undefined,
) {
  if (record) return record;
  if (isPersonalBest) return "PR";
  return record;
}

export function ByCompetitionTable({
  results,
  t,
}: {
  results: ByCompetitionResultsRow[];
  t: TFunction;
}) {
  // Five attempt columns like every other table, more only if a head-to-head set needs them.
  const attemptCount = Math.max(
    ATTEMPT_COLUMN_COUNT,
    attemptColumnCount(results),
  );

  const anyAverages = results.some((res) => res.average !== 0);

  // Newest competition first, and the final before earlier rounds within a competition, matching
  // the legacy profile page.
  const resultsByCompetition = _.groupBy(
    _.orderBy(
      results,
      [
        competitionStartMillis,
        (result) => roundTypes.byId[result.round_type_id].rank,
      ],
      ["desc", "desc"],
    ),
    "competition_id",
  );

  return (
    <Table.ScrollArea rounded="wca" width="full">
      <Table.Root>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader
              width="1%"
              whiteSpace="nowrap"
              textAlign="center"
            >
              {t("competitions.results_table.event")}
            </Table.ColumnHeader>
            <Table.ColumnHeader
              width="1%"
              whiteSpace="nowrap"
              textAlign="center"
            >
              {t("persons.show.place")}
            </Table.ColumnHeader>
            <Table.ColumnHeader
              width="1%"
              whiteSpace="nowrap"
              textAlign="center"
            >
              {t("common.single")}
            </Table.ColumnHeader>
            <Table.ColumnHeader
              width="1%"
              whiteSpace="nowrap"
              textAlign="center"
            >
              {t("common.average")}
            </Table.ColumnHeader>
            <Table.ColumnHeader colSpan={attemptCount} textAlign="center">
              {t("common.solves")}
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {_.flatMap(resultsByCompetition, (competitionResults) => {
            return competitionResults.map((competitorResult, index) => {
              const eventId = competitorResult.event_id;

              const singleRecord = competitorResult.regional_single_record;
              const avgRecord = competitorResult.regional_average_record;

              const isSinglePB = competitorResult.is_personal_best_single;
              const isAvgPB = competitorResult.is_personal_best_average;

              const singleTag = recordOrPersonalBestTag(
                singleRecord,
                isSinglePB,
              );
              const avgTag = recordOrPersonalBestTag(avgRecord, isAvgPB);

              const { definedAttempts, bestResultIndex, worstResultIndex } =
                resultAttempts(competitorResult);

              const isH2H = competitorResult.ranking_mode === "head_to_head";

              if (isH2H) {
                return (
                  <HeadToHeadRoundRows
                    key={competitorResult.id}
                    result={competitorResult}
                    isFirstOfCompetition={index === 0}
                    attemptCount={attemptCount}
                    anyAverages={anyAverages}
                    isSinglePersonalBest={isSinglePB}
                  />
                );
              }

              return (
                <>
                  {index === 0 && (
                    <CompetitionClickableNameCell
                      result={competitorResult}
                      attemptCount={attemptCount}
                    />
                  )}
                  <Table.Row key={competitorResult.id}>
                    <RoundNameCell
                      roundTypeId={competitorResult.round_type_id}
                      rankingMode={competitorResult.ranking_mode}
                      t={t}
                    />
                    <PositionCell
                      result={competitorResult}
                      rankingMode={competitorResult.ranking_mode}
                    />
                    <Table.Cell
                      color={
                        singleTag ? personalBestColor(singleRecord) : undefined
                      }
                      textStyle="bestResult"
                      textAlign="center"
                    >
                      <WithRecordTag recordTag={singleTag}>
                        {formatAttemptResult(competitorResult.best, eventId)}
                      </WithRecordTag>
                    </Table.Cell>
                    {anyAverages && (
                      <Table.Cell
                        color={
                          avgTag ? personalBestColor(avgRecord) : undefined
                        }
                        textStyle="bestResult"
                        textAlign="center"
                      >
                        <WithRecordTag recordTag={avgTag}>
                          {formatAttemptResult(
                            competitorResult.average,
                            eventId,
                          )}
                        </WithRecordTag>
                      </Table.Cell>
                    )}
                    <AttemptsCells
                      attempts={definedAttempts}
                      bestResultIndex={bestResultIndex}
                      worstResultIndex={worstResultIndex}
                      eventId={eventId}
                      attemptCount={attemptCount}
                    />
                  </Table.Row>
                </>
              );
            });
          })}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}

export function CompetitionClickableNameCell({
  result,
  attemptCount,
}: {
  result: ByCompetitionResultsRow;
  attemptCount: number;
}) {
  return (
    <Table.Row>
      <Table.Cell colSpan={LEADING_COLUMN_COUNT + attemptCount}>
        <HStack gap="2">
          {result.competition_championship_types.length > 0 && (
            <NationalChampionshipIcon />
          )}
          <Link asChild>
            <NextLink
              href={route({
                pathname: "/competitions/[competitionId]",
                query: {
                  competitionId: result.competition_id,
                },
              })}
            >
              <Text as="span" fontSize="md" fontWeight="bold">
                {result.competition_short_name}
              </Text>
            </NextLink>
          </Link>
        </HStack>
      </Table.Cell>
    </Table.Row>
  );
}
