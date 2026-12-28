"use client";

import { useState } from "react";
import { SpacerRow } from "./SpacerRow";
import { useVirtualCompetitorRows } from "@/lib/hooks/useVirtualCompetitorRows";
import _ from "lodash";
import { Button, Center, Icon, Link, Table, Text } from "@chakra-ui/react";
import { LuArrowDown, LuArrowUp } from "react-icons/lu";
import { LabelledEventIcon } from "@/components/EventIcon";
import { route } from "nextjs-routes";
import { RegionFlag } from "@/components/WcaFlag";
import { countryName } from "@/components/CountryMap";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { getCollator } from "@/lib/i18n/collation";

type Registration = components["schemas"]["RegistrationDataV2"];

const HEADER_ROW_COUNT = 2;
const ESTIMATED_ROW_HEIGHT = 38;

type SortColumn = "name" | "country" | "total";
type SortOrder = "asc" | "desc";

function SortableColumnHeader({
  column,
  sortColumn,
  sortOrder,
  onSort,
  children,
}: {
  column: SortColumn;
  sortColumn: SortColumn;
  sortOrder: SortOrder;
  onSort: (column: SortColumn) => void;
  children: React.ReactNode;
}) {
  const isSorted = column === sortColumn;
  const ariaSort = sortOrder === "asc" ? "ascending" : "descending";

  return (
    <Table.ColumnHeader aria-sort={isSorted ? ariaSort : "none"}>
      <Button
        variant="plain"
        size="sm"
        p={0}
        h="auto"
        fontWeight="inherit"
        onClick={() => onSort(column)}
      >
        {children}
        {isSorted && (
          <Icon size="sm">
            {sortOrder === "asc" ? <LuArrowUp /> : <LuArrowDown />}
          </Icon>
        )}
      </Button>
    </Table.ColumnHeader>
  );
}

function TotalsRow({
  eventIds,
  registrations,
  t,
}: {
  eventIds: string[];
  registrations: Registration[];
  t: TFunction;
}) {
  const newcomerCount = registrations.filter(
    (registration) => !registration.user.wca_id,
  ).length;

  const countryCount = _.uniqBy(
    registrations,
    (registration) => registration.user.country_iso2,
  ).length;

  const registrationCountByEvent = Object.fromEntries(
    eventIds.map((eventId) => [
      eventId,
      registrations.filter((registration) =>
        registration.competing.event_ids.includes(eventId),
      ).length,
    ]),
  );

  const eventRegistrationCount = _.sum(Object.values(registrationCountByEvent));

  const peopleLabel = t("registrations.registration_info_people.person", {
    count: registrations.length,
  });
  const newcomerLabel = t("registrations.registration_info_people.newcomer", {
    count: newcomerCount,
  });

  return (
    <Table.Row bg="bg.muted">
      <Table.Cell>
        {`${registrations.length} ${peopleLabel} (${newcomerCount} ${newcomerLabel})`}
      </Table.Cell>
      <Table.Cell textAlign="center">{countryCount}</Table.Cell>
      {eventIds.map((eventId) => (
        <Table.Cell key={eventId} textAlign="center" px={0}>
          {registrationCountByEvent[eventId]}
        </Table.Cell>
      ))}
      <Table.Cell>{eventRegistrationCount}</Table.Cell>
    </Table.Row>
  );
}

function CompetitorRow({
  registration,
  index,
  measureElement,
  eventIds,
  competitionId,
  linkToLive,
  loggedUserId,
  t,
}: {
  registration: Registration;
  index: number;
  measureElement: React.Ref<HTMLTableRowElement>;
  eventIds: string[];
  competitionId: string;
  linkToLive: boolean;
  loggedUserId?: number;
  t: TFunction;
}) {
  const isLoggedUser = registration.user_id === loggedUserId;
  return (
    <Table.Row
      ref={measureElement}
      data-index={index}
      aria-rowindex={HEADER_ROW_COUNT + index + 1}
      colorPalette="blue"
      data-selected={isLoggedUser ? "" : undefined}
      _selected={{ "& td": { bg: "colorPalette.subtle" } }}
      aria-current={isLoggedUser ? "true" : undefined}
    >
      {linkToLive ? (
        <Table.Cell>
          <Link
            href={route({
              pathname:
                "/competitions/[competitionId]/live/competitors/[registrationId]",
              query: {
                registrationId: registration.id.toString(),
                competitionId: competitionId,
              },
            })}
          >
            <Text fontWeight="medium">{registration.user.name}</Text>
          </Link>
        </Table.Cell>
      ) : (
        <Table.Cell>
          {registration.user.wca_id ? (
            <Link
              href={route({
                pathname: "/persons/[wcaId]",
                query: { wcaId: registration.user.wca_id },
              })}
            >
              <Text fontWeight="medium">{registration.user.name}</Text>
            </Link>
          ) : (
            <Text fontWeight="medium">{registration.user.name}</Text>
          )}
        </Table.Cell>
      )}
      <Table.Cell>
        <Center>
          <RegionFlag code={registration.user.country_iso2} t={t} />
        </Center>
      </Table.Cell>

      {eventIds.map((eventId) => (
        <Table.Cell key={eventId} textAlign="center">
          {registration.competing.event_ids.includes(eventId) ? (
            <LabelledEventIcon eventId={eventId} t={t} />
          ) : null}
        </Table.Cell>
      ))}
      <Table.Cell>{registration.competing.event_ids.length}</Table.Cell>
    </Table.Row>
  );
}

export default function CompetitorTable({
  eventIds,
  registrations,
  t,
  setPsychSheetEvent,
  linkToLive = false,
  competitionId,
  loggedUserId,
}: {
  eventIds: string[];
  registrations: Registration[];
  setPsychSheetEvent: (eventId: string) => void;
  t: TFunction;
  linkToLive?: boolean;
  competitionId: string;
  loggedUserId?: number;
}) {
  const locale = useLocale();
  const collator = getCollator(locale);
  const [sortColumn, setSortColumn] = useState<SortColumn>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  const changeSort = (column: SortColumn) => {
    const isSameColumn = column === sortColumn;
    const isAscending = sortOrder === "asc";

    setSortColumn(column);
    setSortOrder(isSameColumn && isAscending ? "desc" : "asc");
  };

  const compareByColumn = (a: Registration, b: Registration) => {
    switch (sortColumn) {
      case "name":
        return collator.compare(a.user.name, b.user.name);
      case "country":
        return collator.compare(
          countryName(a.user.country_iso2, t),
          countryName(b.user.country_iso2, t),
        );
      case "total":
        return a.competing.event_ids.length - b.competing.event_ids.length;
    }
  };

  // Name is always the tie-breaker, so equal countries or totals still list alphabetically.
  const orderedRegistrations = registrations.toSorted((a, b) => {
    const comparison = compareByColumn(a, b);
    if (comparison === 0) {
      return collator.compare(a.user.name, b.user.name);
    }
    return sortOrder === "asc" ? comparison : -comparison;
  });

  const columnCount = eventIds.length + 3; // Name, region and total.

  const { rows, measureElement, paddingTop, paddingBottom, observeBody } =
    useVirtualCompetitorRows({
      competitors: orderedRegistrations,
      estimatedRowHeight: ESTIMATED_ROW_HEIGHT,
    });

  return (
    <Table.ScrollArea>
      <Table.Root
        tableLayout="fixed"
        whiteSpace="normal"
        size="sm"
        striped
        aria-rowcount={HEADER_ROW_COUNT + registrations.length}
      >
        <Table.ColumnGroup>
          <Table.Column w="80" />
          <Table.Column w="28" />
          {eventIds.length > 0 && (
            <Table.Column span={eventIds.length} w="10" />
          )}
          <Table.Column w="28" />
        </Table.ColumnGroup>
        <Table.Header>
          <Table.Row>
            <SortableColumnHeader
              column="name"
              sortColumn={sortColumn}
              sortOrder={sortOrder}
              onSort={changeSort}
            >
              {t("results.table_elements.name")}
            </SortableColumnHeader>
            <SortableColumnHeader
              column="country"
              sortColumn={sortColumn}
              sortOrder={sortOrder}
              onSort={changeSort}
            >
              {t("results.table_elements.region")}
            </SortableColumnHeader>
            {eventIds.map((eventId) => (
              <Table.ColumnHeader
                key={eventId}
                onClick={() => setPsychSheetEvent(eventId)}
                cursor="pointer"
                textAlign="center"
                _hover={{ bg: "grey.solid", color: "wcawhite.contrast" }}
              >
                <LabelledEventIcon eventId={eventId} t={t} boxSize="5" />
              </Table.ColumnHeader>
            ))}
            <SortableColumnHeader
              column="total"
              sortColumn={sortColumn}
              sortOrder={sortOrder}
              onSort={changeSort}
            >
              {t("registrations.list.total")}
            </SortableColumnHeader>
          </Table.Row>
          <TotalsRow eventIds={eventIds} registrations={registrations} t={t} />
        </Table.Header>

        <Table.Body ref={observeBody}>
          <SpacerRow height={paddingTop} columnCount={columnCount} />
          {rows.map(({ key, index, competitor: registration }) => (
            <CompetitorRow
              key={key}
              registration={registration}
              index={index}
              measureElement={measureElement}
              eventIds={eventIds}
              competitionId={competitionId}
              linkToLive={linkToLive}
              loggedUserId={loggedUserId}
              t={t}
            />
          ))}
          <SpacerRow height={paddingBottom} columnCount={columnCount} />
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
