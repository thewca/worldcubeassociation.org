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
import { DateTime, Duration } from "luxon";
import _ from "lodash";
import {
  getActivityEventId,
  isOrphanedActivity,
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

// Convert before any calculation: adding minutes to a real midnight counts
// elapsed time, so it ends up an hour off on the day of a DST change
const parseGridTime = (dateTime: string, timeZone: string) =>
  toGridTime(DateTime.fromISO(dateTime).setZone(timeZone));

const MINUTES_IN_DAY = 24 * 60;
// Some room below the last activity, so it doesn't stick to the bottom edge
const END_BUFFER_MINUTES = 10;

// How the schedule is split into days, in `timeZone`.
// A day doesn't have to start at midnight: seen from another time zone, a
// competition's sessions may well run across midnight (e.g. 15:00 - 01:00 for a
// South American competition viewed from Europe). So each day starts at
// `cutMinutes` past midnight, picked so that the hours shown are as few as
// possible, and may run past 24:00 (FullCalendar supports e.g. "25:00").
// The range is the same for every day, so the calendar height doesn't jump
// around when switching days.
const scheduleDayLayout = (activities: WcifActivity[], timeZone: string) => {
  const spans = activities.map((activity) => {
    const start = parseGridTime(activity.startTime, timeZone);
    const end = parseGridTime(activity.endTime, timeZone);

    return {
      startMinuteOfDay: start.hour * 60 + start.minute,
      duration: end.diff(start, "minutes").minutes,
    };
  });

  const hoursShownWhenCutAt = (cutMinutes: number) =>
    Math.max(
      ...spans.map(
        ({ startMinuteOfDay, duration }) =>
          ((startMinuteOfDay - cutMinutes + MINUTES_IN_DAY) % MINUTES_IN_DAY) +
          duration,
      ),
    );

  // Starting a day on the full hour before some activity's start is always optimal
  const candidateCuts = _.uniq(
    spans.map(({ startMinuteOfDay }) => Math.floor(startMinuteOfDay / 60) * 60),
  );

  // Fewest hours shown wins; on a tie, the earliest cut
  const cutMinutes =
    _.minBy(
      candidateCuts,
      (cut) => hoursShownWhenCutAt(cut) * MINUTES_IN_DAY + cut,
    ) ?? 0;

  const lastMinute =
    spans.length > 0
      ? cutMinutes + hoursShownWhenCutAt(cutMinutes) + END_BUFFER_MINUTES
      : MINUTES_IN_DAY;

  // Never more than a day, otherwise consecutive room columns would overlap
  const slotMaxMinutes = Math.min(lastMinute, cutMinutes + MINUTES_IN_DAY);

  // The (calendar) date of the schedule day an activity belongs to
  const dayKeyOf = (activity: WcifActivity) =>
    parseGridTime(activity.startTime, timeZone)
      .minus({ minutes: cutMinutes })
      .toISODate()!;

  return { slotMinMinutes: cutMinutes, slotMaxMinutes, dayKeyOf };
};

const formatSlotTime = (minutes: number) =>
  Duration.fromObject({ minutes }).toFormat("hh:mm:ss");

const MIN_ROOM_COLUMN_WIDTH_PX = 200;

const CalendarView: React.FC<CalendarViewProps> = ({
  timeZone,
  activeVenues,
  activeRooms,
  activeEventIds,
  wcifEvents,
}) => {
  const { t } = useT();
  const lng = useLocale();

  // independent of which rooms are actually selected,
  // to prevent calendar height jumping around
  const activeVenuesActivities = activeVenues.flatMap((venue) =>
    venue.rooms.flatMap((room) => room.activities),
  );

  const { slotMinMinutes, slotMaxMinutes, dayKeyOf } = scheduleDayLayout(
    activeVenuesActivities,
    timeZone,
  );

  const activityDayKeys = activeVenuesActivities.map(dayKeyOf).toSorted();
  const fallbackDayKey = DateTime.now().setZone(timeZone).toISODate()!;
  const firstDay = DateTime.fromISO(activityDayKeys[0] ?? fallbackDayKey, {
    zone: "UTC",
  });
  const lastDay = DateTime.fromISO(activityDayKeys.at(-1) ?? fallbackDayKey, {
    zone: "UTC",
  });

  // Every day from the first to the last one with activities
  const dates = Array.from(
    { length: lastDay.diff(firstDay, "days").days + 1 },
    (_unused, index) => firstDay.plus({ days: index }),
  );

  const dayKeys = dates.map((date) => date.toISODate()!);
  const todayKey = DateTime.now().setZone(timeZone).toISODate()!;

  const [selectedDayKey, setSelectedDayKey] = useState(
    dayKeys.includes(todayKey) ? todayKey : dayKeys[0],
  );

  // Changing the time zone can shift the competition's dates
  const activeDayKey = dayKeys.includes(selectedDayKey)
    ? selectedDayKey
    : dayKeys[0];

  const dayStart = DateTime.fromISO(activeDayKey, { zone: "UTC" });

  const activeDayIndex = dayKeys.indexOf(activeDayKey);

  const isVisibleActivity = (activity: WcifActivity) =>
    ["other", ...activeEventIds].includes(getActivityEventId(activity)) &&
    !isOrphanedActivity(activity, wcifEvents);

  const venueForRoom = (room: WcifRoom) =>
    activeVenues.find((venue) => venue.rooms.some(({ id }) => id === room.id));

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
        slotMinMinutes={slotMinMinutes}
        slotMaxMinutes={slotMaxMinutes}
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
  slotMinMinutes: number;
  slotMaxMinutes: number;
  wcifEvents: WcifEvent[];
}

function RoomColumnsCalendar({
  dayStart,
  timeZone,
  rooms,
  isVisibleActivity,
  venueForRoom,
  showVenues,
  slotMinMinutes,
  slotMaxMinutes,
  wcifEvents,
}: RoomColumnsCalendarProps) {
  const { t } = useT();
  const lng = useLocale();
  const { colorMode } = useColorMode();

  // The schedule day runs from `slotMinMinutes` past midnight for 24 hours
  // (see `scheduleDayLayout`), so it may end the next morning
  const windowStart = dayStart.plus({ minutes: slotMinMinutes });
  const windowEnd = windowStart.plus({ days: 1 });
  const visibleEnd = dayStart.plus({ minutes: slotMaxMinutes });

  const fcActivities = rooms.flatMap((room, columnIndex) =>
    room.activities.filter(isVisibleActivity).flatMap((activity) => {
      const start = parseGridTime(activity.startTime, timeZone);
      const end = parseGridTime(activity.endTime, timeZone);

      // Cut at the end of the visible range, so activities never spill over
      // into the neighbouring room's column
      if (start < windowStart || start >= windowEnd) return [];

      // May be before `start` in the hour that repeats when DST ends;
      // FullCalendar then shows the activity without an end time
      const clippedEnd = DateTime.min(end, visibleEnd);

      const eventName = activity.activityCode.startsWith("other")
        ? activity.name
        : localizeActivityName(t, activity, wcifEvents);
      const eventColor = activity.activityCode.startsWith("other")
        ? ACTIVITY_OTHER_GREY
        : room.color;

      return [
        {
          title: eventName,
          start: start.plus({ days: columnIndex }).toJSDate(),
          end: clippedEnd.plus({ days: columnIndex }).toJSDate(),
          color: eventColor,
          contrastColor: getTextColor(eventColor),
        },
      ];
    }),
  );

  // Which room a header column belongs to: column `i` is drawn on "day + i"
  const roomForColumnDate = (date: Date) =>
    rooms[Math.round((date.getTime() - dayStart.toMillis()) / DAY_IN_MS)];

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
                  start: dayStart.toJSDate(),
                  end: dayStart.plus({ days: rooms.length }).toJSDate(),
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
            slotMinTime={formatSlotTime(slotMinMinutes)}
            slotMaxTime={formatSlotTime(slotMaxMinutes)}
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
