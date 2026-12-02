"use client";

import { useState } from "react";
import _ from "lodash";
import { Box, Button, Icon, Link, Table, Text } from "@chakra-ui/react";
import { LuArrowDown, LuArrowUp } from "react-icons/lu";
import { LabelledEventIcon } from "@/components/EventIcon";
import { route } from "nextjs-routes";
import WcaFlag from "@/components/WcaFlag";
import { countryName } from "@/components/CountryMap";
import { Tooltip } from "@/components/ui/tooltip";
import { components } from "@/types/openapi";
import { TFunction } from "i18next";

type Registration = components["schemas"]["RegistrationDataV2"];

type SortColumn = "name" | "country" | "total";
type SortOrder = "asc" | "desc";

const sortKeyFor = (
  column: SortColumn,
  t: TFunction,
): ((registration: Registration) => string | number) => {
  switch (column) {
    case "name":
      return (registration) => registration.user.name.toLowerCase();
    case "country":
      return (registration) =>
        countryName(registration.user.country_iso2, t).toLowerCase();
    case "total":
      return (registration) => registration.competing.event_ids.length;
  }
};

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

// The flag stands in for the region name, so it has to carry the name itself:
//   as a tooltip for sighted users, and as a label for assistive tech.
function RegionFlag({ code, t }: { code: string; t: TFunction }) {
  const regionName = countryName(code, t);

  return (
    <Tooltip content={regionName}>
      <Box as="span" display="inline-flex">
        <WcaFlag
          code={code}
          size="sm"
          role="img"
          aria-hidden={false}
          aria-label={regionName}
        />
      </Box>
    </Tooltip>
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

  const eventRegistrationCount = _.sum(
    Object.values(registrationCountByEvent),
  );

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
      <Table.Cell>{countryCount}</Table.Cell>
      {eventIds.map((eventId) => (
        <Table.Cell key={eventId} textAlign="center">
          {registrationCountByEvent[eventId]}
        </Table.Cell>
      ))}
      <Table.Cell>{eventRegistrationCount}</Table.Cell>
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
}: {
  eventIds: string[];
  registrations: Registration[];
  setPsychSheetEvent: (eventId: string) => void;
  t: TFunction;
  linkToLive?: boolean;
  competitionId: string;
}) {
  const [sortColumn, setSortColumn] = useState<SortColumn>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  const changeSort = (column: SortColumn) => {
    const isSameColumn = column === sortColumn;
    const isAscending = sortOrder === "asc";

    setSortColumn(column);
    setSortOrder(isSameColumn && isAscending ? "desc" : "asc");
  };

  // Name is always the tie-breaker, so equal countries or totals still list alphabetically.
  const orderedRegistrations = _.orderBy(
    registrations,
    [sortKeyFor(sortColumn, t), sortKeyFor("name", t)],
    [sortOrder, "asc"],
  );

  return (
    <Table.ScrollArea>
      <Table.Root width="100%" size="sm">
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
          <TotalsRow
            eventIds={eventIds}
            registrations={registrations}
            t={t}
          />
        </Table.Header>

        <Table.Body>
          {orderedRegistrations.map((registration) => (
              <Table.Row key={registration.id}>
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
                        <Text fontWeight="medium">
                          {registration.user.name}
                        </Text>
                      </Link>
                    ) : (
                      <Text fontWeight="medium">{registration.user.name}</Text>
                    )}
                  </Table.Cell>
                )}
                <Table.Cell>
                  <RegionFlag code={registration.user.country_iso2} t={t} />
                </Table.Cell>

                {eventIds.map((eventId) => (
                  <Table.Cell key={eventId} textAlign="center">
                    {registration.competing.event_ids.includes(eventId) ? (
                      <LabelledEventIcon eventId={eventId} t={t} />
                    ) : null}
                  </Table.Cell>
                ))}
                <Table.Cell>
                  {registration.competing.event_ids.length}
                </Table.Cell>
              </Table.Row>
            ))}
        </Table.Body>
      </Table.Root>
    </Table.ScrollArea>
  );
}
