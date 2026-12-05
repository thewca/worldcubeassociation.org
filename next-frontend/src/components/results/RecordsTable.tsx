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
  SlimRecordsRow,
} from "@/components/results/RecordsRow";
import { ATTEMPT_COLUMN_COUNT } from "@/components/results/TableCells";
import { useT } from "@/lib/i18n/useI18n";
import events, { EventId, WCA_EVENT_IDS } from "@/lib/wca/data/events";
import EventIcon from "@/components/EventIcon";

interface WrapperTableProps {
  records: components["schemas"]["RecordByEvent"];
  show: string;
}

interface HistoryTableProps {
  records: components["schemas"]["RecordByEvent"];
}

interface MixedHistoryTableProps {
  records: components["schemas"]["Record"][];
}

interface RecordsTableProps {
  records: components["schemas"]["Record"][];
}

interface SlimRecordsTableProps {
  records: components["schemas"]["RecordByEvent"];
}

interface SeparateRecordsTableProps {
  recordsByType: {
    single: components["schemas"]["Record"][];
    average: components["schemas"]["Record"][];
  };
}

export default function RecordsTable({ records, show }: WrapperTableProps) {
  const { t } = useT();
  if (show === "mixed") {
    return (
      <VStack align="stretch" gap={6}>
        {WCA_EVENT_IDS.map((event) => {
          const recordsByEvent = records[event as EventId];

          return (
            recordsByEvent && (
              <VStack key={event} align="stretch">
                <Heading size="2xl">
                  <EventIcon eventId={event} t={t} /> {events.byId[event].name}
                </Heading>
                <MixedRecordsTable records={recordsByEvent} />
              </VStack>
            )
          );
        })}
      </VStack>
    );
  }

  if (show === "slim") {
    return <SlimRecordsTable records={records} />;
  }

  if (show === "separate") {
    // Make sure we don't include any unofficial events and keep the right order
    const allRecords = WCA_EVENT_IDS.reduce(
      (acc, event) => [...(records[event as EventId] ?? []), ...acc],
      [] as components["schemas"]["Record"][],
    ).toReversed();

    const average = allRecords.filter((record) => record.type === "average");
    const single = allRecords.filter((record) => record.type === "single");

    return <SeparateRecordsTable recordsByType={{ average, single }} />;
  }

  if (show === "history") {
    return <HistoryTable records={records} />;
  }

  if (show === "mixed history") {
    const allRecords = WCA_EVENT_IDS.reduce(
      (acc, event) => [...(records[event as EventId] ?? []), ...acc],
      [] as components["schemas"]["Record"][],
    ).sort((a, b) => b.start_date.localeCompare(a.start_date));

    return <MixedHistoryTable records={allRecords} />;
  }
}

const HISTORY_BATCH_SIZE = 100;
const HISTORY_LOAD_MARGIN = "0px 0px 600px 0px";

function MixedHistoryTable({ records }: MixedHistoryTableProps) {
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
              <Table.ColumnHeader textAlign="center">
                {t("results.table_elements.date_circa")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.table_elements.event")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.table_elements.name")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.selector_elements.type_selector.single")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.selector_elements.type_selector.average")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
                {t("results.table_elements.region")}
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">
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
              <HistoryRow
                key={`${record.id}-${index}`}
                record={record}
                mixed
                t={t}
              />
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

function HistoryTable({ records }: HistoryTableProps) {
  const { t } = useT();

  return (
    <VStack align="stretch" gap={6}>
      {WCA_EVENT_IDS.map((eventId) => {
        if (!records[eventId as EventId]) return;

        const groupedByType = _.groupBy(
          records[eventId as EventId],
          (record) => record.type,
        );
        const single = groupedByType["single"];
        const average = groupedByType["average"];

        return (
          <VStack key={eventId} align="stretch">
            <Heading size="2xl">
              <EventIcon eventId={eventId} t={t} /> {events.byId[eventId].name}
            </Heading>
            <Table.ScrollArea rounded="md">
              <Table.Root size="xs" striped>
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader textAlign="center">
                      {t("results.table_elements.date_circa")}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="center">
                      {t("results.table_elements.name")}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="center">
                      {t("results.selector_elements.type_selector.single")}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="center">
                      {t("results.selector_elements.type_selector.average")}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="center">
                      {t("results.table_elements.region")}
                    </Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="center">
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
                    <HistoryRow key={record.id} record={record} t={t} />
                  ))}
                  {average?.map((record) => (
                    <HistoryRow key={record.id} record={record} t={t} />
                  ))}
                </Table.Body>
              </Table.Root>
            </Table.ScrollArea>
          </VStack>
        );
      })}
    </VStack>
  );
}

function SlimRecordsTable({ records }: SlimRecordsTableProps) {
  const { t } = useT();

  return (
    <Table.ScrollArea rounded="md">
      <Table.Root size="xs" striped>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.name")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("common.single")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.event")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.name")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("common.average")}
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
          {WCA_EVENT_IDS.map((eventId) => {
            const eventRecords = records[eventId as EventId];
            if (!eventRecords) {
              return null;
            }
            const single = eventRecords.filter(
              (record) => record.type === "single",
            );
            const average = eventRecords.filter(
              (record) => record.type === "average",
            );

            return (
              <SlimRecordsRow
                key={eventId}
                singles={single}
                averages={average}
                t={t}
              />
            );
          })}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}

function SeparateRecordsTable({ recordsByType }: SeparateRecordsTableProps) {
  const { t } = useT();

  return (
    <VStack align="stretch" gap={6}>
      {["single", "average"].map((type) => (
        <VStack align="stretch" key={type}>
          <Heading size="2xl">
            {t(`results.selector_elements.type_selector.${type}`)}
          </Heading>
          <Table.ScrollArea rounded="md">
            <Table.Root size="xs" striped>
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.event")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.result")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.name")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.region")}
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="center">
                    {t("results.table_elements.competition")}
                  </Table.ColumnHeader>
                  {type === "average" && (
                    <Table.ColumnHeader
                      colSpan={ATTEMPT_COLUMN_COUNT}
                      textAlign="center"
                    >
                      {t("results.table_elements.solves")}
                    </Table.ColumnHeader>
                  )}
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {recordsByType[type as "single" | "average"].map((record) => (
                  <SeparateRecordsRow key={record.id} record={record} t={t} />
                ))}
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
            <Table.ColumnHeader textAlign="center">
              {t("results.selector_elements.type_selector.type")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.name")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.result")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
              {t("results.table_elements.region")}
            </Table.ColumnHeader>
            <Table.ColumnHeader textAlign="center">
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
