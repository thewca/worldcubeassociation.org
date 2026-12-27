import { Link as ChakraLink, Table } from "@chakra-ui/react";
import { TFunction } from "i18next";
import Link from "next/link";
import { route } from "nextjs-routes";
import EventName from "@/components/EventName";
import { RegionFlag } from "@/components/WcaFlag";
import { RecordTag } from "@/components/results/TableCells";
import { getWcaLiveRoundUrl } from "@/lib/wca/live/getExternalLiveUrl";
import { formatAttemptResult } from "@/lib/wca/wcif/attempts";
import { components } from "@/types/openapi";

type LiveRecord = components["schemas"]["LiveRecord"];

const roundHref = (record: LiveRecord) =>
  route({
    pathname: "/competitions/[competitionId]/live/rounds/[roundId]",
    query: {
      competitionId: record.competition_id,
      roundId: record.round_wcif_id,
    },
  });

export default function LiveRecordsTable({
  records,
  t,
}: {
  records: LiveRecord[];
  t: TFunction;
}) {
  return (
    <Table.ScrollArea maxH="xs">
      <Table.Root size="sm" striped stickyHeader whiteSpace="nowrap">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader>
              {t("competitions.live.overview.record")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.region")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.event")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.selector_elements.type_selector.type")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.result")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("competitions.live.results.competitor")}
            </Table.ColumnHeader>
            <Table.ColumnHeader hideBelow="md">
              {t("results.table_elements.competition")}
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {records.map((record) => (
            <Table.Row key={record.id}>
              <Table.Cell>
                <RecordTag recordTag={record.record_tag} />
              </Table.Cell>
              <Table.Cell>
                <RegionFlag code={record.country_iso2} t={t} />
              </Table.Cell>
              <Table.Cell>
                <EventName eventId={record.event_id} t={t} />
              </Table.Cell>
              <Table.Cell>{t(`common.${record.record_type}`)}</Table.Cell>
              <Table.Cell>
                {formatAttemptResult(record.value, record.event_id)}
              </Table.Cell>
              <Table.Cell width={{ base: "full", md: "auto" }}>
                {record.name}
              </Table.Cell>
              <Table.Cell hideBelow="md" width="full">
                {record.competition_scoretaking_software === "wca_live" ? (
                  <ChakraLink
                    href={getWcaLiveRoundUrl(
                      record.competition_id,
                      record.round_wcif_id,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {record.competition_name}
                  </ChakraLink>
                ) : (
                  <ChakraLink asChild>
                    <Link href={roundHref(record)}>
                      {record.competition_name}
                    </Link>
                  </ChakraLink>
                )}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
