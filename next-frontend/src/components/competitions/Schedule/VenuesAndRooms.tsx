"use client";

import React, { useMemo, useState } from "react";
import {
  Button,
  Heading,
  Alert,
  Box,
  HStack,
  Link,
  Select,
  Portal,
  createListCollection,
  CheckboxGroup,
  CheckboxCard,
} from "@chakra-ui/react";
import { getTextColor } from "@/lib/wca/calendar";
import { useT } from "@/lib/i18n/useI18n";
import { Trans } from "react-i18next";

import {
  toDegrees,
  type WcifRoom,
  type WcifVenue,
} from "@/lib/wca/wcif/activities";
import { googleMapsPlaceUrl } from "@/lib/wca/maps";
import { LuGlobe } from "react-icons/lu";

interface VenuesAndRoomsProps {
  wcifVenues: WcifVenue[];
  activeVenue?: WcifVenue;
  activeVenueIndex: number;
  setActiveVenueIndex: (index: number) => void;
  rooms: WcifRoom[];
  activeRoomIds: number[];
  updateRooms: (newRooms: number[]) => void;
  toggleRoom: (roomId: number) => void;
  clearRooms: () => void;
  setActiveTimeZone: (tz: string) => void;
}

export default function VenuesAndRooms({
  wcifVenues,
  activeVenue,
  activeVenueIndex,
  setActiveVenueIndex,
  rooms,
  activeRoomIds,
  updateRooms,
  toggleRoom,
  clearRooms,
  setActiveTimeZone,
}: VenuesAndRoomsProps) {
  const venueCount = wcifVenues.length;

  const setActiveVenueIndexAndResetRooms = (newVenueIndex: number) => {
    const newVenues =
      newVenueIndex > -1 ? [wcifVenues[newVenueIndex]] : wcifVenues;

    const ids = newVenues
      .flatMap((venue) => venue.rooms)
      .map((room) => room.id);

    updateRooms(ids);
    setActiveVenueIndex(newVenueIndex);
  };

  const setTimeZoneForRoom = (roomId: number) => {
    const venueForRoom = wcifVenues.find((venue) =>
      venue.rooms.some((room) => room.id === roomId),
    );

    if (venueForRoom) {
      setActiveTimeZone(venueForRoom.timezone);
    }
  };

  const [showTimeZoneButton, setShowTimeZoneButton] = useState(false);

  const { t } = useT();

  return (
    <>
      {venueCount > 1 && (
        <VenueSelector
          wcifVenues={wcifVenues}
          activeVenueIndex={activeVenueIndex}
          setActiveVenueIndex={setActiveVenueIndexAndResetRooms}
        />
      )}

      <VenueInfo activeVenue={activeVenue} venueCount={venueCount} />

      {rooms.length > 1 && (
        <Box>
          <HStack gap="2" marginBottom="2" wrap="wrap">
            <Heading size="sm">
              {t("competitions.schedule.rooms_panel.title")}
            </Heading>
            <Button onClick={() => updateRooms(rooms.map((room) => room.id))}>
              {t("competitions.schedule.rooms_panel.all")}
            </Button>
            <Button onClick={() => clearRooms()}>
              {t("competitions.schedule.rooms_panel.none")}
            </Button>
            <Button
              onClick={() =>
                setShowTimeZoneButton((buttonState) => !buttonState)
              }
            >
              {t("competitions.schedule.rooms_panel.show_buttons")}
            </Button>
          </HStack>
          <RoomSelector
            rooms={rooms}
            activeRoomIds={activeRoomIds}
            toggleRoom={toggleRoom}
            setTimeZoneForRoom={setTimeZoneForRoom}
            showTimeZoneButton={showTimeZoneButton}
          />
        </Box>
      )}
    </>
  );
}

interface VenueSelectorProps {
  wcifVenues: WcifVenue[];
  activeVenueIndex: number;
  setActiveVenueIndex: (index: number) => void;
}

function VenueSelector({
  wcifVenues,
  activeVenueIndex,
  setActiveVenueIndex,
}: VenueSelectorProps) {
  const { t } = useT();

  const venueCollection = useMemo(
    () =>
      createListCollection({
        items: [
          { value: "-1", label: t("competitions.schedule.all_venues") },
          ...wcifVenues.map((venue, index) => ({
            value: `${index}`,
            label: venue.name,
          })),
        ],
      }),
    [wcifVenues, t],
  );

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

interface RoomSelectorProps {
  rooms: WcifRoom[];
  activeRoomIds: number[];
  toggleRoom: (roomId: number) => void;
  setTimeZoneForRoom: (roomId: number) => void;
  showTimeZoneButton: boolean;
}

function RoomSelector({
  rooms,
  activeRoomIds,
  toggleRoom,
  setTimeZoneForRoom,
  showTimeZoneButton,
}: RoomSelectorProps) {
  const { t } = useT();

  return (
    <CheckboxGroup columns={Math.min(4, rooms.length)}>
      {rooms.map(({ id, name, color }) => (
        <CheckboxCard.Root
          key={id}
          checked={activeRoomIds.includes(id)}
          onCheckedChange={() => toggleRoom(id)}
        >
          <CheckboxCard.HiddenInput />
          <CheckboxCard.Control
            backgroundColor={color}
            color={getTextColor(color)}
            opacity={activeRoomIds.includes(id) ? 1 : 0.5}
          >
            <CheckboxCard.Indicator />
            <CheckboxCard.Content>
              <CheckboxCard.Label>{name}</CheckboxCard.Label>
            </CheckboxCard.Content>
          </CheckboxCard.Control>
          {showTimeZoneButton && (
            <CheckboxCard.Addon>
              <Button onClick={() => setTimeZoneForRoom(id)}>
                <LuGlobe />
                {t("competitions.schedule.rooms_panel.use_time_zone")}
              </Button>
            </CheckboxCard.Addon>
          )}
        </CheckboxCard.Root>
      ))}
    </CheckboxGroup>
  );
}

interface VenueInfoProps {
  activeVenue?: WcifVenue;
  venueCount: number;
}

function VenueInfo({ activeVenue, venueCount }: VenueInfoProps) {
  const { t } = useT();

  if (activeVenue === undefined) {
    return (
      <Alert.Root status="info" colorPalette="gray">
        <Alert.Content>
          <Alert.Description>
            {t("competitions.schedule.venue_selection_all", {
              venueCount,
            })}
          </Alert.Description>
        </Alert.Content>
      </Alert.Root>
    );
  }

  const { name, timezone } = activeVenue || {};

  const latitude = toDegrees(activeVenue?.latitudeMicrodegrees);
  const longitude = toDegrees(activeVenue?.longitudeMicrodegrees);

  const mapLink = googleMapsPlaceUrl(latitude, longitude);

  return (
    <Alert.Root status="info" colorPalette="gray">
      <Alert.Content>
        <Alert.Title>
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
          />
        </Alert.Title>
        <Alert.Description>
          {t("competitions.schedule.timezone_message", {
            timezone,
            interpolation: { escapeValue: false },
          })}
        </Alert.Description>
      </Alert.Content>
    </Alert.Root>
  );
}
