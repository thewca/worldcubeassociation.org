"use client";

import React from "react";
import {
  Button,
  ButtonGroup,
  Fieldset,
  HStack,
  IconButton,
  Link,
  Select,
  SimpleGrid,
  Portal,
  Text,
  createListCollection,
  CheckboxGroup,
  CheckboxCard,
  Icon,
} from "@chakra-ui/react";
import { Tooltip } from "@/components/ui/tooltip";
import { useT } from "@/lib/i18n/useI18n";
import { Trans } from "react-i18next";

import {
  toDegrees,
  type WcifRoom,
  type WcifVenue,
} from "@/lib/wca/wcif/activities";
import { googleMapsPlaceUrl } from "@/lib/wca/maps";
import { LuGlobe, LuMapPin } from "react-icons/lu";

interface VenueSelectorProps {
  wcifVenues: WcifVenue[];
  activeVenueIndex: number;
  setActiveVenueIndex: (index: number) => void;
}

export function VenueSelector({
  wcifVenues,
  activeVenueIndex,
  setActiveVenueIndex,
}: VenueSelectorProps) {
  const { t } = useT();

  const venueCollection = createListCollection({
    items: [
      { value: "-1", label: t("competitions.schedule.all_venues") },
      ...wcifVenues.map((venue, index) => ({
        value: `${index}`,
        label: venue.name,
      })),
    ],
  });

  return (
    <Select.Root
      collection={venueCollection}
      value={[`${activeVenueIndex}`]}
      onValueChange={(e) => setActiveVenueIndex(Number(e.value[0]))}
    >
      <Select.HiddenSelect />
      <Select.Label>{t("competitions.competition_info.venue")}</Select.Label>
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText />
        </Select.Trigger>
        <Select.IndicatorGroup>
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>
      <Portal>
        <Select.Positioner>
          <Select.Content>
            {venueCollection.items.map((item) => (
              <Select.Item key={item.value} item={item}>
                {item.label}
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Positioner>
      </Portal>
    </Select.Root>
  );
}

interface VenueInfoProps {
  activeVenue?: WcifVenue;
  venueCount: number;
}

export function VenueInfo({ activeVenue, venueCount }: VenueInfoProps) {
  const { t } = useT();

  if (activeVenue === undefined) {
    return (
      <Text textStyle="sm" color="fg.muted">
        {t("competitions.schedule.venue_selection_all", { venueCount })}
      </Text>
    );
  }

  const { name, timezone } = activeVenue;

  const latitude = toDegrees(activeVenue.latitudeMicrodegrees);
  const longitude = toDegrees(activeVenue.longitudeMicrodegrees);

  const mapLink = googleMapsPlaceUrl(latitude, longitude);

  return (
    <HStack align="start" gap="2" textStyle="sm" color="fg.muted">
      <Icon flexShrink={0} mt="0.5">
        <LuMapPin />
      </Icon>
      <Text>
        {/* `Trans` parses the interpolated string as markup, so the venue name (user input)
            stays in its own variable and only gets filled into the link text afterwards. */}
        <Trans
          t={t}
          i18nKey="competitions.schedule.venue_selection_html"
          count={venueCount}
          values={{
            venue_name: "<venueLink>%{venueLinkText}</venueLink>",
            venueLinkText: name,
          }}
          components={{
            venueLink: (
              <Link
                href={mapLink}
                target="_blank"
                rel="noopener noreferrer"
                display="inline"
              />
            ),
          }}
        />{" "}
        {t("competitions.schedule.timezone_message", {
          timezone,
          interpolation: { escapeValue: false },
        })}
      </Text>
    </HStack>
  );
}

interface RoomFilterProps {
  wcifVenues: WcifVenue[];
  rooms: WcifRoom[];
  activeRoomIds: number[];
  updateRooms: (newRooms: number[]) => void;
  toggleRoom: (roomId: number) => void;
  clearRooms: () => void;
  showVenueName: boolean;
  setActiveTimeZone: (tz: string) => void;
}

export function RoomFilter({
  wcifVenues,
  rooms,
  activeRoomIds,
  updateRooms,
  toggleRoom,
  clearRooms,
  showVenueName,
  setActiveTimeZone,
}: RoomFilterProps) {
  const { t } = useT();

  const venueForRoom = (roomId: number) =>
    wcifVenues.find((venue) => venue.rooms.some((room) => room.id === roomId));

  // Picking a room's time zone only matters when the visible rooms don't all share one
  const showTimeZoneButton =
    new Set(rooms.map((room) => venueForRoom(room.id)?.timezone)).size > 1;

  const timeZoneButtonLabel = t(
    "competitions.schedule.rooms_panel.use_time_zone",
  );

  return (
    <Fieldset.Root>
      <Fieldset.Legend textStyle="label" asChild>
        <HStack align="baseline" wrap="wrap">
          {t("competitions.schedule.rooms_panel.title")}
          <ButtonGroup size={{ base: "xs", lg: "sm" }}>
            <Button
              onClick={() => updateRooms(rooms.map((room) => room.id))}
              colorPalette="blue"
            >
              {t("competitions.schedule.rooms_panel.all")}
            </Button>
            <Button
              onClick={() => clearRooms()}
              colorPalette="blue"
              variant="outline"
            >
              {t("competitions.schedule.rooms_panel.none")}
            </Button>
          </ButtonGroup>
        </HStack>
      </Fieldset.Legend>
      <CheckboxGroup>
        <SimpleGrid
          columns={{ base: 1, sm: 2, lg: Math.min(4, rooms.length) }}
          gap="2"
        >
          {rooms.map(({ id, name, color }) => (
            <CheckboxCard.Root
              key={id}
              variant="surface"
              colorPalette="green"
              bg="bg"
              _checked={{ bg: "colorPalette.subtle" }}
              borderInlineStartWidth="6px"
              borderInlineStartColor={color}
              checked={activeRoomIds.includes(id)}
              onCheckedChange={() => toggleRoom(id)}
            >
              <CheckboxCard.HiddenInput />
              <CheckboxCard.Control alignItems="center">
                <CheckboxCard.Content>
                  <CheckboxCard.Label>{name}</CheckboxCard.Label>
                  {showVenueName && (
                    <CheckboxCard.Description>
                      {venueForRoom(id)?.name}
                    </CheckboxCard.Description>
                  )}
                </CheckboxCard.Content>
                {showTimeZoneButton && (
                  <Tooltip content={timeZoneButtonLabel}>
                    <IconButton
                      aria-label={timeZoneButtonLabel}
                      variant="ghost"
                      size="xs"
                      onClick={(e) => {
                        // The card is a <label>, so don't let this click toggle the room
                        e.preventDefault();
                        const venue = venueForRoom(id);
                        if (venue) setActiveTimeZone(venue.timezone);
                      }}
                    >
                      <LuGlobe />
                    </IconButton>
                  </Tooltip>
                )}
                <CheckboxCard.Indicator />
              </CheckboxCard.Control>
            </CheckboxCard.Root>
          ))}
        </SimpleGrid>
      </CheckboxGroup>
    </Fieldset.Root>
  );
}
