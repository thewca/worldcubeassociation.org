"use client";

import React, { useState } from "react";
import themePlugin from "@fullcalendar/react/themes/classic";
import luxonFormatPlugin from "@fullcalendar/format-luxon3";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import {
  Box,
  Em,
  HStack,
  IconButton,
  Tabs,
  Text,
  VStack,
} from "@chakra-ui/react";
import { LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { useT } from "@/lib/i18n/useI18n";
import { useLocale } from "@/lib/i18n/LocaleProvider";
import { useColorMode } from "@/components/ui/color-mode";
import { DateTime } from "luxon";
import {
  earliestTimeOfDayWithBuffer,
  getActivityEventId,
  isOrphanedActivity,
  latestTimeOfDayWithBuffer,
  localizeActivityName,
} from "@/lib/wca/wcif/activities";
import { ACTIVITY_OTHER_GREY, getTextColor } from "@/lib/wca/calendar";

import type {
  WcifActivity,
  WcifRoom,
  WcifVenue,
} from "@/lib/wca/wcif/activities";
import type { WcifEvent } from "@/lib/wca/wcif/rounds";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";

interface CalendarViewProps {
  dates: DateTime[];
  timeZone: string;
  activeVenues: WcifVenue[];
  activeRooms: WcifRoom[];
  activeEventIds: string[];
  wcifEvents: WcifEvent[];
}

// We can render custom content for the individual fullcalendar events, by
// passing in a render function as the `eventContent` param to the `FullCalendar`
// component.
// This can be used to add a tooltip (to display round information, as the old
// calendar used to do), better indicate that an event continues after midnight,
// etc.
// However, then we have to recreate the default line-break and sizing logic of
// the name/time ourselves, which is annoying...
// Once https://github.com/fullcalendar/fullcalendar/issues/5927 is available,
// we can take the default content and just wrap a tooltip around it, which is
// exactly what we want.
// (Alternatively, implement the `eventClick` param to `FullCalendar` and have it
// open a modal. But that's a bit clunky so we're not doing it, for now at least.)

// Rooms are shown as columns of a regular time grid: room `i` is drawn on
// "day + i" and the date headers are replaced by room names. The free
// FullCalendar build has no resource (= room) columns, and this keeps a single
// time axis with aligned columns.
const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Those consecutive dates aren't the actual competition day, so one of them may
// have a DST change that the real day doesn't. Drawing the same wall-clock times
// in UTC, which has no DST, avoids shifting activities.
const toGridTime = (time: DateTime) =>
  time.setZone("UTC", { keepLocalTime: true });

const MIN_ROOM_COLUMN_WIDTH_PX = 200;

const CalendarView: React.FC<CalendarViewProps> = ({
  dates,
  timeZone,
  activeVenues,
  activeRooms,
  activeEventIds,
  wcifEvents,
}) => {
  const { t } = useT();
  const lng = useLocale();

  const dayKeys = dates.map((date) => date.toISODate()!);
  const todayKey = DateTime.now().setZone(timeZone).toISODate()!;

  const [selectedDayKey, setSelectedDayKey] = useState(
    dayKeys.includes(todayKey) ? todayKey : dayKeys[0],
  );

  // Changing the time zone can shift the competition's dates
  const activeDayKey = dayKeys.includes(selectedDayKey)
    ? selectedDayKey
    : dayKeys[0];

  const dayStart = DateTime.fromISO(activeDayKey, { zone: timeZone });

  const activeDayIndex = dayKeys.indexOf(activeDayKey);

  const isVisibleActivity = (activity: WcifActivity) =>
    ["other", ...activeEventIds].includes(getActivityEventId(activity)) &&
    !isOrphanedActivity(activity, wcifEvents);

  const venueForRoom = (room: WcifRoom) =>
    activeVenues.find((venue) => venue.rooms.some(({ id }) => id === room.id));

  // independent of which rooms are actually selected,
  // to prevent calendar height jumping around
  const activeVenuesActivities = activeVenues.flatMap((venue) =>
    venue.rooms.flatMap((room) => room.activities),
  );

  const calendarStart =
    earliestTimeOfDayWithBuffer(activeVenuesActivities, timeZone) ?? "00:00:00";
  const calendarEnd =
    latestTimeOfDayWithBuffer(activeVenuesActivities, timeZone) ?? "00:00:00";

  return (
    <VStack alignItems="stretch" gap="4">
      {dates.length > 1 && (
        <>
          <Tabs.Root
            hideBelow="lg"
            variant="enclosed"
            fitted
            value={activeDayKey}
            onValueChange={(e) => setSelectedDayKey(e.value)}
          >
            <Tabs.List>
              {dates.map((date, index) => (
                <Tabs.Trigger key={dayKeys[index]} value={dayKeys[index]}>
                  {date.toLocaleString(
                    { weekday: "short", day: "numeric", month: "short" },
                    { locale: lng },
                  )}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
          <HStack hideFrom="lg" justify="space-between" gap="2">
            <IconButton
              variant="outline"
              size="sm"
              aria-label={t("competitions.schedule.previous_day")}
              disabled={activeDayIndex === 0}
              onClick={() => setSelectedDayKey(dayKeys[activeDayIndex - 1])}
            >
              <LuChevronLeft />
            </IconButton>
            <Text fontWeight="semibold" textAlign="center" aria-live="polite">
              {dates[activeDayIndex].toLocaleString(DateTime.DATE_HUGE, {
                locale: lng,
              })}
            </Text>
            <IconButton
              variant="outline"
              size="sm"
              aria-label={t("competitions.schedule.next_day")}
              disabled={activeDayIndex === dates.length - 1}
              onClick={() => setSelectedDayKey(dayKeys[activeDayIndex + 1])}
            >
              <LuChevronRight />
            </IconButton>
          </HStack>
        </>
      )}

      <RoomColumnsCalendar
        dayStart={dayStart}
        timeZone={timeZone}
        rooms={activeRooms}
        isVisibleActivity={isVisibleActivity}
        venueForRoom={venueForRoom}
        showVenues={activeVenues.length > 1}
        calendarStart={calendarStart}
        calendarEnd={calendarEnd}
        wcifEvents={wcifEvents}
      />
    </VStack>
  );
};

interface RoomColumnsCalendarProps {
  dayStart: DateTime;
  timeZone: string;
  rooms: WcifRoom[];
  isVisibleActivity: (activity: WcifActivity) => boolean;
  venueForRoom: (room: WcifRoom) => WcifVenue | undefined;
  showVenues: boolean;
  calendarStart: string;
  calendarEnd: string;
  wcifEvents: WcifEvent[];
}

function RoomColumnsCalendar({
  dayStart,
  timeZone,
  rooms,
  isVisibleActivity,
  venueForRoom,
  showVenues,
  calendarStart,
  calendarEnd,
  wcifEvents,
}: RoomColumnsCalendarProps) {
  const { t } = useT();
  const lng = useLocale();
  const { colorMode } = useColorMode();

  const dayEnd = dayStart.plus({ days: 1 });

  const fcActivities = rooms.flatMap((room, columnIndex) =>
    room.activities.filter(isVisibleActivity).flatMap((activity) => {
      const start = DateTime.fromISO(activity.startTime).setZone(timeZone);
      const end = DateTime.fromISO(activity.endTime).setZone(timeZone);

      // Only the part of the activity on the selected day, so that nothing
      // spills over into the neighbouring room's column
      const clippedStart = DateTime.max(start, dayStart);
      const clippedEnd = DateTime.min(end, dayEnd);

      if (clippedStart >= clippedEnd) return [];

      const eventName = activity.activityCode.startsWith("other")
        ? activity.name
        : localizeActivityName(t, activity, wcifEvents);
      const eventColor = activity.activityCode.startsWith("other")
        ? ACTIVITY_OTHER_GREY
        : room.color;

      return [
        {
          title: eventName,
          start: toGridTime(clippedStart)
            .plus({ days: columnIndex })
            .toJSDate(),
          end: toGridTime(clippedEnd).plus({ days: columnIndex }).toJSDate(),
          color: eventColor,
          contrastColor: getTextColor(eventColor),
        },
      ];
    }),
  );

  // Which room a header column belongs to: column `i` is drawn on "day + i".
  // FullCalendar may hand us the column's date either as the real instant of
  // midnight in `timeZone`, or as that calendar date at midnight UTC; the
  // latter is always a whole number of days since the epoch.
  const roomForColumnDate = (date: Date) => {
    const millis = date.getTime();
    const columnZero =
      millis % DAY_IN_MS === 0
        ? Date.UTC(dayStart.year, dayStart.month - 1, dayStart.day)
        : dayStart.toMillis();

    return rooms[Math.round((millis - columnZero) / DAY_IN_MS)];
  };

  return (
    <>
      <Box overflowX="auto">
        <Box minW={`${rooms.length * MIN_ROOM_COLUMN_WIDTH_PX}px`}>
          <FullCalendar
            colorScheme={colorMode}
            // plugins for the basic FullCalendar implementation.
            //   - themePlugin: To make sure you actually see something
            //   - timeGridPlugin: Display days as vertical grid
            //   - luxonFormatPlugin: Support Luxon3 formatting strings
            plugins={[themePlugin, timeGridPlugin, luxonFormatPlugin]}
            // define our "own" view: one column per room (see above)
            initialView="roomsForDay"
            views={{
              roomsForDay: {
                type: "timeGrid",
                visibleRange: {
                  start: toGridTime(dayStart).toJSDate(),
                  end: toGridTime(dayStart)
                    .plus({ days: rooms.length })
                    .toJSDate(),
                },
              },
            }}
            // the columns are rooms, not real days: never mark one as "today"
            now={dayStart.minus({ years: 100 }).toISO()!}
            dayHeaderContent={({ date }) => (
              <DayHeader
                date={date}
                roomForColumnDate={roomForColumnDate}
                venueForRoom={venueForRoom}
                showVenues={showVenues}
              />
            )}
            // by default, FC offers support for separate "whole-day" events
            allDaySlot={false}
            // by default, FC would show a "skip to next day" toolbar
            headerToolbar={false}
            slotMinTime={calendarStart}
            slotMaxTime={calendarEnd}
            slotDuration="00:15:00"
            height="auto"
            locale={lng}
            timeZone="UTC"
            events={fcActivities}
          />
        </Box>
      </Box>
      {fcActivities.length === 0 && (
        <Em>{t("competitions.schedule.no_activities")}</Em>
      )}
    </>
  );
}

function DayHeader({
  date,
  roomForColumnDate,
  venueForRoom,
  showVenues,
}: {
  date: Date;
  roomForColumnDate: (date: Date) => WcifRoom;
  venueForRoom: (room: WcifRoom) => WcifVenue | undefined;
  showVenues: boolean;
}) {
  const room = roomForColumnDate(date);
  if (!room) return null;

  const venue = showVenues ? venueForRoom(room) : undefined;

  return (
    <HStack
      gap="2"
      justify="center"
      paddingY="1"
      title={venue ? room.name : undefined}
    >
      <Box
        width="3"
        height="3"
        borderRadius="full"
        flexShrink={0}
        style={{ backgroundColor: room.color }}
      />
      <VStack gap="0" alignItems="start" minW="0">
        <Text fontWeight="semibold" truncate>
          {venue ? venue.name : room.name}
        </Text>
        {venue && (
          <Text textStyle="xs" color="fg.muted" truncate>
            {venue.timezone}
          </Text>
        )}
      </VStack>
    </HStack>
  );
}

export default CalendarView;
