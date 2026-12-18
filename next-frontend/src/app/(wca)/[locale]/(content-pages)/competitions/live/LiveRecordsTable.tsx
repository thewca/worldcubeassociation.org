import { HStack, LinkOverlay, Table } from "@chakra-ui/react";
import { TFunction } from "i18next";
import Link from "next/link";
import { route } from "nextjs-routes";
import WcaFlag from "@/components/WcaFlag";
import { WithRecordTag } from "@/components/results/TableCells";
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
      <Table.Root size="sm" variant="competitions">
        <Table.Body>
          {records.map((record) => (
            <Table.Row key={record.id} position="relative">
              <Table.Cell>
                <LinkOverlay asChild focusVisibleRing="outside">
                  <Link href={roundHref(record)}>
                    {t(`events.${record.event_id}`)}
                  </Link>
                </LinkOverlay>
              </Table.Cell>
              <Table.Cell>{t(`common.${record.record_type}`)}</Table.Cell>
              <Table.Cell>
                <WithRecordTag recordTag={record.record_tag}>
                  {formatAttemptResult(record.value, record.event_id)}
                </WithRecordTag>
              </Table.Cell>
              <Table.Cell width="full">
                <HStack gap="2">
                  <WcaFlag code={record.country_iso2} flexShrink="0" />
                  {record.name}
                </HStack>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
