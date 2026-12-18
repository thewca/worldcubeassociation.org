"use client";

import { Box, Heading, Table, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { useOnInView } from "react-intersection-observer";
import { components } from "@/types/openapi";
import _ from "lodash";
import {
  HistoryRow,
  MixedRecordsRow,
  SeparateRecordsRow,
} from "@/components/results/RecordsRow";
import { ATTEMPT_COLUMN_COUNT } from "@/components/results/TableCells";
import { useT } from "@/lib/i18n/useI18n";
import { WCA_EVENT_IDS } from "@/lib/wca/data/events";
import EventIcon from "@/components/EventIcon";
import type { RecordsFilters } from "@/lib/wca/results/records";

type WrapperTableProps = Pick<RecordsFilters, "view" | "groupBy"> & {
  records: components["schemas"]["RecordByEvent"];
};

interface RecordsTableProps {
  records: components["schemas"]["Record"][];
}

interface SeparateRecordsTableProps {
  recordsByType: {
    single: components["schemas"]["Record"][];
    average: components["schemas"]["Record"][];
  };
}

export default function RecordsTable({
  records,
  view,
  groupBy,
}: WrapperTableProps) {
  const { t } = useT();
  if (view === "history") {
    // Preserve the mixed history order for records set on the same date.
    const allRecords = WCA_EVENT_IDS.toReversed()
      .flatMap((event) => records[event] ?? [])
      .sort((a, b) => b.start_date.localeCompare(a.start_date));

    return <HistoryTable records={allRecords} />;
  }

  if (groupBy === "event") {
    return (
      <VStack align="stretch" gap={6}>
        {WCA_EVENT_IDS.map((event) => {
          const recordsByEvent = records[event];

          return (
            recordsByEvent && (
              <VStack key={event} align="stretch">
                <Heading
                  size={{ base: "xl", md: "2xl" }}
                  display="flex"
                  alignItems="center"
                  gap={2}
                >
                  <EventIcon eventId={event} t={t} flexShrink={0} />
                  {t(`events.${event}`)}
                </Heading>
                <MixedRecordsTable records={recordsByEvent} />
              </VStack>
            )
          );
        })}
      </VStack>
    );
  }

  const allRecords = WCA_EVENT_IDS.flatMap((event) =>
    (records[event] ?? []).toReversed(),
  );
  const average = allRecords.filter((record) => record.type === "average");
  const single = allRecords.filter((record) => record.type === "single");

  return <SeparateRecordsTable recordsByType={{ average, single }} />;
}

const HISTORY_BATCH_SIZE = 100;
const HISTORY_LOAD_MARGIN = "0px 0px 600px 0px";

function HistoryTable({ records }: RecordsTableProps) {
  const { t } = useT();
  const [visibleCount, setVisibleCount] = useState(HISTORY_BATCH_SIZE);
  const loadMoreRef = useOnInView<HTMLDivElement>(
    (inView) => {
      if (inView) setVisibleCount((count) => count + HISTORY_BATCH_SIZE);
    },
    { rootMargin: HISTORY_LOAD_MARGIN },
  );

  return (
    <>
      <Table.ScrollArea rounded="md">
        <Table.Root size="xs" striped>
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>
                {t("results.table_elements.date_circa")}
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                {t("results.table_elements.event")}
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                {t("results.table_elements.name")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.selector_elements.type_selector.single")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.selector_elements.type_selector.average")}
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                {t("results.table_elements.region")}
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                {t("results.table_elements.competition")}
              </Table.ColumnHeader>
              <Table.ColumnHeader
                colSpan={ATTEMPT_COLUMN_COUNT}
                textAlign="center"
              >
                {t("results.table_elements.solves")}
              </Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {records.slice(0, visibleCount).map((record, index) => (
              <HistoryRow key={`${record.id}-${index}`} record={record} t={t} />
            ))}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
      {visibleCount < records.length && (
        <Box ref={loadMoreRef} h="1" aria-hidden="true" />
      )}
    </>
  );
}

const SEPARATE_RECORD_TYPES = ["single", "average"] as const;

function SeparateRecordsTable({ recordsByType }: SeparateRecordsTableProps) {
  const { t } = useT();

  return (
    <VStack align="stretch" gap={6}>
      {SEPARATE_RECORD_TYPES.map((type) => (
        <VStack align="stretch" key={type}>
          <Heading size={{ base: "xl", md: "2xl" }}>
            {t(`results.selector_elements.type_selector.${type}`)}
          </Heading>
          <Table.ScrollArea rounded="md" overflowY="hidden">
            <Table.Root size="xs" striped>
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader>
                    {t("results.table_elements.event")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.result")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {t("results.table_elements.name")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {t("results.table_elements.region")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader>
                    {t("results.table_elements.competition")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader
                    colSpan={ATTEMPT_COLUMN_COUNT}
                    textAlign="center"
                  >
                    {type === "average" && t("results.table_elements.solves")}
                  </Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {recordsByType[type].map((record) => (
                  <SeparateRecordsRow key={record.id} record={record} t={t} />
                ))}
              </Table.Body>
              {/* The other table's rows, collapsed: they take up no space but still count
                    towards the column widths, so both tables size their columns from the
                    same content and line up. Their own body keeps them out of the striping. */}
              <Table.Body
                visibility="collapse"
                display={{ base: "none", md: "table-row-group" }}
                aria-hidden
              >
                {recordsByType[type === "single" ? "average" : "single"].map(
                  (record) => (
                    <SeparateRecordsRow key={record.id} record={record} t={t} />
                  ),
                )}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>
        </VStack>
      ))}
    </VStack>
  );
}

function MixedRecordsTable({ records }: RecordsTableProps) {
  const { t } = useT();

  const groupedByType = _.groupBy(records, (record) => record.type);
  const single = groupedByType["single"];
  const average = groupedByType["average"];

  return (
    <Table.ScrollArea rounded="md">
      <Table.Root
        size="xs"
        striped
        tableLayout="fixed"
        minW="6xl"
        whiteSpace="normal"
        overflowWrap="anywhere"
      >
        <Table.ColumnGroup>
          <Table.Column w="16" />
          <Table.Column w={{ base: "3xs", md: "2xs" }} />
          <Table.Column w="24" />
          <Table.Column w="32" />
          <Table.Column w="64" />
          <Table.Column span={ATTEMPT_COLUMN_COUNT} />
        </Table.ColumnGroup>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader>
              {t("results.selector_elements.type_selector.type")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.name")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.result")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.region")}
            </Table.ColumnHeader>
            <Table.ColumnHeader>
              {t("results.table_elements.competition")}
            </Table.ColumnHeader>
            <Table.ColumnHeader
              colSpan={ATTEMPT_COLUMN_COUNT}
              textAlign="center"
            >
              {t("results.table_elements.solves")}
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {single?.map((record) => (
            <MixedRecordsRow key={record.id} record={record} t={t} />
          ))}
          {average?.map((record) => (
            <MixedRecordsRow key={record.id} record={record} t={t} />
          ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
