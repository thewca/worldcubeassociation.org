import { HStack, Link, Table, Text } from "@chakra-ui/react";
import { route } from "nextjs-routes";
import WcaFlag from "@/components/WcaFlag";
import CountryMap from "@/components/CountryMap";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import events from "@/lib/wca/data/events";
import { SpacerRow } from "./SpacerRow";
import { useVirtualCompetitorRows } from "@/lib/hooks/useVirtualCompetitorRows";

const HEADER_ROW_COUNT = 1;
const ESTIMATED_ROW_HEIGHT = 46;

type PsychSheetSortBy = components["schemas"]["PsychSheet"]["sort_by"];

export default function PsychsheetTable({
  psychSheet,
  eventId,
  sortBy,
  t,
  setSortBy,
  loggedUserId,
}: {
  psychSheet: components["schemas"]["PsychSheet"];
  eventId: string;
  sortBy: PsychSheetSortBy;
  t: TFunction;
  setSortBy: (sortBy: PsychSheetSortBy) => void;
  loggedUserId?: number;
}) {
  // Multi-blind has no average ranking, so single is the only way to sort it.
  const showAverage = !events.byId[eventId]?.is_multiple_blindfolded;
  const columnCount = showAverage ? 7 : 5;
  const registrations = psychSheet.sorted_rankings;

  const { rows, measureElement, paddingTop, paddingBottom, observeBody } =
    useVirtualCompetitorRows({
      competitors: registrations,
      estimatedRowHeight: ESTIMATED_ROW_HEIGHT,
    });

  return (
    <Table.ScrollArea>
      <Table.Root
        tableLayout="fixed"
        whiteSpace="normal"
        striped
        aria-rowcount={HEADER_ROW_COUNT + Math.max(1, registrations.length)}
      >
        <Table.ColumnGroup>
          <Table.Column w="7ch" />
          <Table.Column w="80" />
          <Table.Column w="48" />
          <Table.Column w="9ch" />
          <Table.Column w={showAverage ? "28" : "40"} />
          {showAverage && (
            <>
              <Table.Column w="28" />
              <Table.Column w="9ch" />
            </>
          )}
        </Table.ColumnGroup>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader>
              {t("common.ranking_abbreviations.position")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.name")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("common.user.representing")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("common.ranking_abbreviations.world")}
            </Table.ColumnHeader>
            <Table.ColumnHeader
              cursor="pointer"
              aria-sort={sortBy === "single" ? "ascending" : "none"}
              onClick={() => setSortBy("single")}
            >
              {t("common.single")}
            </Table.ColumnHeader>
            {showAverage && (
              <>
                <Table.ColumnHeader
                  cursor="pointer"
                  aria-sort={sortBy === "average" ? "ascending" : "none"}
                  onClick={() => setSortBy("average")}
                >
                  {t("common.average")}
                </Table.ColumnHeader>
                <Table.ColumnHeader>
                  {t("common.ranking_abbreviations.world")}
                </Table.ColumnHeader>
              </>
            )}
          </Table.Row>
        </Table.Header>

        {registrations.length === 0 ? (
          <Table.Body>
            <Table.Row>
              <Table.Cell colSpan={columnCount} textAlign="center">
                {t("competitions.registration_v2.list.empty")}
              </Table.Cell>
            </Table.Row>
          </Table.Body>
        ) : (
          <Table.Body ref={observeBody}>
            <SpacerRow height={paddingTop} columnCount={columnCount} />
            {rows.map(({ key, index, competitor: registration }) => {
              const isLoggedUser = registration.user_id === loggedUserId;
              return (
                <Table.Row
                  key={key}
                  ref={measureElement}
                  data-index={index}
                  aria-rowindex={HEADER_ROW_COUNT + index + 1}
                  colorPalette="blue"
                  // `striped` paints the cells of odd rows, which would cover a
                  //   background on the row itself, so the highlight targets the cells.
                  data-selected={isLoggedUser ? "" : undefined}
                  _selected={{ "& td": { bg: "colorPalette.subtle" } }}
                  aria-current={isLoggedUser ? "true" : undefined}
                >
                  {/* Tied competitors repeat the position of the one above them,
                    so we mute it to show it isn't a position of its own. */}
                  <Table.Cell
                    color={registration.tied_previous ? "fg.muted" : undefined}
                  >
                    {registration.pos}
                  </Table.Cell>
                  <Table.Cell>
                    {registration.wca_id ? (
                      <Link
                        href={route({
                          pathname: "/persons/[wcaId]",
                          query: { wcaId: registration.wca_id },
                        })}
                      >
                        <Text fontWeight={isLoggedUser ? "bold" : "medium"}>
                          {registration.name}
                        </Text>
                      </Link>
                    ) : (
                      <Text fontWeight={isLoggedUser ? "bold" : "medium"}>
                        {registration.name}
                      </Text>
                    )}
                  </Table.Cell>
                  <Table.Cell>
                    <HStack>
                      <WcaFlag code={registration.country_iso2} size="sm" />
                      <CountryMap
                        code={registration.country_iso2}
                        t={t}
                        fontWeight="bold"
                      />
                    </HStack>
                  </Table.Cell>
                  <Table.Cell>{registration.single_rank}</Table.Cell>
                  <Table.Cell>
                    {formatAttemptResult(registration.single_best, eventId)}
                  </Table.Cell>
                  {showAverage && (
                    <>
                      <Table.Cell>
                        {formatAttemptResult(
                          registration.average_best,
                          eventId,
                        )}
                      </Table.Cell>
                      <Table.Cell>{registration.average_rank}</Table.Cell>
                    </>
                  )}
                </Table.Row>
              );
            })}
            <SpacerRow height={paddingBottom} columnCount={columnCount} />
          </Table.Body>
        )}
      </Table.Root>
    </Table.ScrollArea>
  );
}
