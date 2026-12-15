"use client";

import React, { useState } from "react";
import CalendarView from "./CalendarView";
import TableView from "./TableView";
import TimeZoneSelector from "./TimeZoneSelector";
import { RoomFilter, VenueInfo, VenueSelector } from "./VenuesAndRooms";
import ViewSelector from "./ViewSelector";
import {
  earliestWithLongestTieBreaker,
  type WcifSchedule,
} from "@/lib/wca/wcif/activities";
import type { WcifEvent } from "@/lib/wca/wcif/rounds";
import useSet from "@/lib/hooks/useSet";
import useStoredState from "@/lib/hooks/useStoredState";
import { getDatesBetweenInclusive } from "@/lib/wca/dates";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Collapsible,
  EmptyState,
  HStack,
  Link,
  SimpleGrid,
  Stack,
  StackSeparator,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useT } from "@/lib/i18n/useI18n";
import { FormEventSelector } from "@/components/EventSelector";
import WcaDocsIcon from "@/components/icons/WcaDocsIcon";
import { Tooltip } from "@/components/ui/tooltip";
import {
  LuChevronDown,
  LuChevronUp,
  LuFilter,
  LuGlobe,
  LuRotateCcw,
} from "react-icons/lu";

interface ScheduleProps {
  wcifSchedule: WcifSchedule;
  wcifEvents: WcifEvent[];
  competitionName: string;
  competitionId: string;
}

export default function Schedule({
  wcifSchedule,
  wcifEvents,
  competitionName,
  competitionId,
}: ScheduleProps) {
  // venues

  const { venues } = wcifSchedule;
  const mainVenueIndex = 0;
  const venueCount = venues.length;
  const [activeVenueIndex, setActiveVenueIndex] = useState(-1);

  const activeVenueOrNull =
    venueCount === 1
      ? venues[0]
      : activeVenueIndex !== -1
        ? venues[activeVenueIndex]
        : undefined;
  const activeVenues = activeVenueOrNull ? [activeVenueOrNull] : venues;

  // time zones

  const [followVenueSelection, setFollowVenueSelection] = useState(true);
  const [activeTimeZone, setActiveTimeZone] = useState(
    venues[mainVenueIndex].timezone,
  );

  const uniqueTimeZones = [...new Set(venues.map((venue) => venue.timezone))];
  const timeZoneCount = uniqueTimeZones.length;

  // rooms

  const roomsOfActiveVenues = activeVenues.flatMap((venue) => venue.rooms);
  const activeRoomIds = useSet(roomsOfActiveVenues.map((room) => room.id));
  const activeRooms = roomsOfActiveVenues.filter((room) =>
    activeRoomIds.asSet.has(room.id),
  );

  const changeVenue = (newIndex: number) => {
    // -1 represents "all venues"
    const newVenues = newIndex >= 0 ? [venues[newIndex]] : venues;

    activeRoomIds.update(
      newVenues.flatMap((venue) => venue.rooms).map((room) => room.id),
    );

    if (newIndex >= 0 && followVenueSelection) {
      setActiveTimeZone(venues[newIndex].timezone);
    }

    setActiveVenueIndex(newIndex);
  };

  // events

  const availableEventIds = wcifEvents.map(({ id }) => id);
  const activeEventIds = useSet(availableEventIds);

  // filters

  const [filtersOpen, setFiltersOpen] = useState(false);

  const hasRoomFilter = roomsOfActiveVenues.length > 1;
  const isFiltered =
    activeRooms.length < roomsOfActiveVenues.length ||
    activeEventIds.asArray.length < availableEventIds.length;

  const resetFilters = () => {
    activeRoomIds.update(roomsOfActiveVenues.map((room) => room.id));
    activeEventIds.update(availableEventIds);
  };

  // view

  const [activeView, setActiveView] = useStoredState(
    "calendar",
    "scheduleView",
  );

  const [isTableExpanded, setIsTableExpanded] = useStoredState(
    true,
    "scheduleTableExpanded",
  );

  const allActivitiesSorted = venues
    .flatMap((venue) => venue.rooms)
    .flatMap((room) => room.activities)
    .toSorted(earliestWithLongestTieBreaker);

  // use this, rather than wcif's startDate, in-case viewing in different time zone
  const firstStartTime = allActivitiesSorted[0].startTime;
  const lastStartTime =
    allActivitiesSorted[allActivitiesSorted.length - 1].startTime;

  const activeDates = getDatesBetweenInclusive(
    firstStartTime,
    lastStartTime,
    activeTimeZone,
  );

  const { t } = useT();

  const pdfLink = `https://www.worldcubeassociation.org/competitions/${competitionId}.pdf`;

  const filterSummary = [
    hasRoomFilter &&
      `${t("competitions.schedule.rooms_panel.title")} ${activeRooms.length}/${roomsOfActiveVenues.length}`,
    `${t("competitions.competition_form.events")} ${activeEventIds.asArray.length}/${availableEventIds.length}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <VStack gap="4" alignItems="stretch">
      <Stack
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "center" }}
        gap="3"
      >
        <Text textStyle="sm" color="fg.muted">
          {t("competitions.schedule.schedule_change_warning")}
        </Text>
        <Tooltip content={t("competitions.competition_info.pdf.download_pdf")}>
          <Button variant="outline" size="sm" flexShrink={0} asChild>
            <Link href={pdfLink} color="inherit" textDecoration="none">
              <WcaDocsIcon />
              {t("competitions.competition_info.pdf.download")}
            </Link>
          </Button>
        </Tooltip>
      </Stack>

      <Box>
        <Stack separator={<StackSeparator />} gap="4">
          <VStack alignItems="stretch" gap="3">
            <SimpleGrid
              columns={{ base: 1, lg: venueCount > 1 ? 2 : 1 }}
              gap="4"
              alignItems="start"
            >
              {venueCount > 1 && (
                <VenueSelector
                  wcifVenues={venues}
                  activeVenueIndex={activeVenueIndex}
                  setActiveVenueIndex={changeVenue}
                />
              )}
              <TimeZoneSelector
                activeVenue={activeVenueOrNull}
                hasMultipleVenues={venueCount > 1}
                activeTimeZone={activeTimeZone}
                setActiveTimeZone={setActiveTimeZone}
                followVenueSelection={followVenueSelection}
                setFollowVenueSelection={setFollowVenueSelection}
              />
            </SimpleGrid>

            <VenueInfo
              activeVenue={activeVenueOrNull}
              venueCount={venueCount}
            />

            {timeZoneCount > 1 && (
              <Alert.Root status="warning" size="sm">
                <Alert.Indicator />
                <Alert.Title>
                  {t("competitions.schedule.multiple_timezones_available")}
                </Alert.Title>
              </Alert.Root>
            )}
          </VStack>

          <Collapsible.Root
            open={filtersOpen}
            onOpenChange={(e) => setFiltersOpen(e.open)}
          >
            <HStack justify="space-between" wrap="wrap" gap="2">
              <HStack gap="2" textStyle="sm">
                <LuFilter />
                <Text>{filterSummary}</Text>
              </HStack>
              <HStack gap="2">
                {isFiltered && (
                  <Button size="xs" variant="ghost" onClick={resetFilters}>
                    <LuRotateCcw />
                    {t("competitions.index.reset_filters")}
                  </Button>
                )}
                <Collapsible.Trigger asChild>
                  <Button size="xs" variant="outline">
                    {filtersOpen ? <LuChevronUp /> : <LuChevronDown />}
                    {filtersOpen
                      ? t("competitions.index.hide_filters")
                      : t("competitions.index.show_filters")}
                  </Button>
                </Collapsible.Trigger>
              </HStack>
            </HStack>
            <Collapsible.Content>
              <VStack alignItems="stretch" gap="5" paddingTop="4">
                {hasRoomFilter && (
                  <RoomFilter
                    wcifVenues={venues}
                    rooms={roomsOfActiveVenues}
                    activeRoomIds={activeRoomIds.asArray}
                    updateRooms={activeRoomIds.update}
                    toggleRoom={activeRoomIds.toggle}
                    clearRooms={activeRoomIds.clear}
                    showVenueName={
                      activeVenueOrNull === undefined && venueCount > 1
                    }
                    setActiveTimeZone={setActiveTimeZone}
                  />
                )}
                <FormEventSelector
                  title={t("competitions.competition_form.events")}
                  eventList={availableEventIds}
                  selectedEvents={activeEventIds.asArray}
                  onEventClick={activeEventIds.toggle}
                  onAllClick={() => activeEventIds.update(availableEventIds)}
                  onClearClick={activeEventIds.clear}
                  showBreakBeforeButtons={false}
                />
              </VStack>
            </Collapsible.Content>
          </Collapsible.Root>
        </Stack>
      </Box>

      <VStack alignItems="stretch" gap="3">
        <ViewSelector activeView={activeView} setActiveView={setActiveView} />

        <HStack justify="space-between" wrap="wrap" gap="2">
          <HStack gap="2" textStyle="sm" color="fg.muted">
            <LuGlobe />
            <Text>
              {t("competitions.schedule.timezone_setting")}{" "}
              <Text as="span" fontWeight="semibold" color="fg">
                {activeTimeZone}
              </Text>
            </Text>
          </HStack>
          {activeView === "table" && (
            <Checkbox.Root
              size="sm"
              checked={isTableExpanded}
              onCheckedChange={(e) => setIsTableExpanded(!!e.checked)}
            >
              <Checkbox.HiddenInput />
              <Checkbox.Control />
              <Checkbox.Label>
                {t("competitions.schedule.more_details")}
              </Checkbox.Label>
            </Checkbox.Root>
          )}
        </HStack>
      </VStack>

      {activeRooms.length === 0 ? (
        <EmptyState.Root size="sm">
          <EmptyState.Content>
            <EmptyState.Indicator>
              <LuFilter />
            </EmptyState.Indicator>
            <EmptyState.Title>
              {t("competitions.schedule.no_activities")}
            </EmptyState.Title>
            <Button size="sm" variant="outline" onClick={resetFilters}>
              <LuRotateCcw />
              {t("competitions.index.reset_filters")}
            </Button>
          </EmptyState.Content>
        </EmptyState.Root>
      ) : activeView === "calendar" ? (
        <CalendarView
          dates={activeDates}
          timeZone={activeTimeZone}
          activeVenues={activeVenues}
          activeRooms={activeRooms}
          activeEventIds={activeEventIds.asArray}
          wcifEvents={wcifEvents}
        />
      ) : (
        <TableView
          dates={activeDates}
          timeZone={activeTimeZone}
          activeRooms={activeRooms}
          activeEventIds={activeEventIds.asArray}
          activeVenue={activeVenueOrNull}
          competitionName={competitionName}
          wcifEvents={wcifEvents}
          isExpanded={isTableExpanded}
        />
      )}
    </VStack>
  );
}
