import { HStack, Link, Table, Text } from "@chakra-ui/react";
import { route } from "nextjs-routes";
import WcaFlag from "@/components/WcaFlag";
import CountryMap from "@/components/CountryMap";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import events from "@/lib/wca/data/events";
import { useSession } from "@/auth.client";

type PsychSheetSortBy = components["schemas"]["PsychSheet"]["sort_by"];

export default function PsychsheetTable({
  psychSheet,
  eventId,
  sortBy,
  t,
  setSortBy,
}: {
  psychSheet: components["schemas"]["PsychSheet"];
  eventId: string;
  sortBy: PsychSheetSortBy;
  t: TFunction;
  setSortBy: (sortBy: PsychSheetSortBy) => void;
}) {
  // Matched on the user id rather than the WCA ID, so newcomers see their own row too.
  const { data: session } = useSession();
  const loggedUserId = session?.user.wcaUserId;

  // Multi-blind has no average ranking, so single is the only way to sort it.
  const showAverage = !events.byId[eventId]?.is_multiple_blindfolded;
  const columnCount = showAverage ? 7 : 5;

  return (
    <Table.ScrollArea>
      <Table.Root width="100%" striped>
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

        <Table.Body>
          {psychSheet.sorted_rankings.length === 0 && (
            <Table.Row>
              <Table.Cell colSpan={columnCount} textAlign="center">
                {t("competitions.registration_v2.list.empty")}
              </Table.Cell>
            </Table.Row>
          )}
          {psychSheet.sorted_rankings.map((registration) => {
            const isLoggedUser =
              loggedUserId != null && registration.user_id === loggedUserId;
            return (
              <Table.Row
                key={registration.user_id}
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
                      {formatAttemptResult(registration.average_best, eventId)}
                    </Table.Cell>
                    <Table.Cell>{registration.average_rank}</Table.Cell>
                  </>
                )}
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
