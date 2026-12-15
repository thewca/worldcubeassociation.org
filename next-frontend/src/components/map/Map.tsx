"use client";

import Loading from "@/components/ui/loading";
import { Box, useToken } from "@chakra-ui/react";
import { hasPassedEndOfDay } from "@/lib/wca/dates";
import MapContainer, { Layer, Source } from "react-map-gl/maplibre";
import type {
  MapEvent,
  MapLayerMouseEvent,
  SymbolLayerSpecification,
} from "react-map-gl/maplibre";
import type { FeatureCollection, Point } from "geojson";
import { LngLat, setWorkerUrl, type Offset } from "maplibre-gl";
import { DateTime } from "luxon";
import "maplibre-gl/dist/maplibre-gl.css";
import { useState } from "react";
import FlyoutDrawer, {
  type FlyoutCompetition,
} from "../competitions/FlyoutDrawer";
import CompetitionList from "./CompetitionList";
import CompetitionPicker from "./CompetitionPicker";
import LocationPopup from "./LocationPopup";

interface MapProps {
  competitions: FlyoutCompetition[];
  isLoading?: boolean;
}

// Limit number of markers on map, especially for "All Past Competitions"
export const MAP_DISPLAY_LIMIT = 500;

// via https://maplibre.org/maplibre-gl-js/docs/#__tabbed_1_5
setWorkerUrl(
  new URL(
    "maplibre-gl/dist/maplibre-gl-worker.mjs",
    import.meta.url,
  ).toString(),
);

const TILE_STYLE = "https://tiles.openfreemap.org/styles/bright";

const PIN_LAYER_ID = "competition-pins";
const UPCOMING_PIN_ICON_ID = "competition-pin-upcoming";
const PAST_PIN_ICON_ID = "competition-pin-past";
const PIN_ICON_PIXEL_RATIO = 4;
const PIN_ICON_SIZE = 128;
const PIN_DISPLAY_SIZE = PIN_ICON_SIZE / PIN_ICON_PIXEL_RATIO;
// The pin is drawn on a 24-unit square, with its round head centred at y = 10.
const PIN_VIEWBOX_SIZE = 24;
const PIN_HEAD_CENTER_Y = 10;
// The icon is anchored at its bottom edge, so this is how far above the anchor
//   the head's centre (and the count) sits on screen.
const PIN_HEAD_CENTER_OFFSET =
  (PIN_DISPLAY_SIZE * (PIN_VIEWBOX_SIZE - PIN_HEAD_CENTER_Y)) /
  PIN_VIEWBOX_SIZE;
// Counts past this would not fit in the pin's head.
const MAX_SHOWN_PIN_COUNT = 99;
// The count gets smaller as it gains digits, so it stays inside the pin's head.
const ONE_DIGIT_COUNT_TEXT_SIZE = 12;
const TWO_DIGIT_COUNT_TEXT_SIZE = 10;
const CAPPED_COUNT_TEXT_SIZE = 8;
// The white outline that keeps a pin visible on top of another pin or a dark map.
const PIN_HALO_WIDTH = 0.75;

// The popup can open above, below or beside the pin, so each anchor needs its
//   own offset to clear the pin.
const POPUP_OFFSETS: Offset = {
  center: [0, -PIN_HEAD_CENTER_OFFSET],
  top: [0, 0],
  "top-left": [0, 0],
  "top-right": [0, 0],
  bottom: [0, -PIN_DISPLAY_SIZE],
  "bottom-left": [0, -PIN_DISPLAY_SIZE],
  "bottom-right": [0, -PIN_DISPLAY_SIZE],
  left: [PIN_DISPLAY_SIZE / 2, -PIN_HEAD_CENTER_OFFSET],
  right: [-PIN_DISPLAY_SIZE / 2, -PIN_HEAD_CENTER_OFFSET],
};

// Lucide's `map-pin` as a filled silhouette, without its centre hole: the
//   number of competitions is drawn there instead. One raster per pin colour:
//   maplibre's `icon-color` needs an SDF image, and an SDF re-derived from a
//   rasterised glyph has visibly ragged edges at this size.
const pinIconSvg = (color: string, halo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_ICON_SIZE}" height="${PIN_ICON_SIZE}" viewBox="0 0 ${PIN_VIEWBOX_SIZE} ${PIN_VIEWBOX_SIZE}"><path fill="${color}" stroke="${halo}" stroke-width="${PIN_HALO_WIDTH}" d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z"/></svg>`;

const competitionCount: ["get", string] = ["get", "count"];

const PIN_LAYOUT: SymbolLayerSpecification["layout"] = {
  "icon-image": [
    "case",
    ["get", "isOver"],
    PAST_PIN_ICON_ID,
    UPCOMING_PIN_ICON_ID,
  ],
  "icon-anchor": "bottom",
  "icon-allow-overlap": true,
  "text-field": [
    "case",
    [">", competitionCount, MAX_SHOWN_PIN_COUNT],
    `${MAX_SHOWN_PIN_COUNT}+`,
    ["to-string", competitionCount],
  ],
  "text-font": ["Noto Sans Bold"],
  "text-size": [
    "step",
    competitionCount,
    ONE_DIGIT_COUNT_TEXT_SIZE,
    10,
    TWO_DIGIT_COUNT_TEXT_SIZE,
    MAX_SHOWN_PIN_COUNT + 1,
    CAPPED_COUNT_TEXT_SIZE,
  ],
  "text-allow-overlap": true,
};

// Each competition's venue is geocoded on its own, so the same venue usually ends up
//   a few metres apart rather than at identical coordinates.
const SAME_LOCATION_RADIUS_METERS = 100;

interface MapLocation {
  key: string;
  position: LngLat;
  competitions: FlyoutCompetition[];
}

// Venues that host many competitions are mostly looked up for their latest ones,
//   so those go first in the list.
const newestFirst = (a: FlyoutCompetition, b: FlyoutCompetition) =>
  DateTime.fromISO(b.start_date).toMillis() -
  DateTime.fromISO(a.start_date).toMillis();

const groupIntoLocations = (competitions: FlyoutCompetition[]): MapLocation[] =>
  competitions
    .reduce<MapLocation[]>((locations, competition) => {
      const position = new LngLat(
        competition.longitude_degrees,
        competition.latitude_degrees,
      );

      // A location keeps the position of its first competition, so the input order only
      //   matters for competitions spread wider than the radius, not for a single venue.
      const nearbyLocation = locations.find(
        (location) =>
          location.position.distanceTo(position) <= SAME_LOCATION_RADIUS_METERS,
      );

      if (!nearbyLocation) {
        return [
          ...locations,
          { key: competition.id, position, competitions: [competition] },
        ];
      }

      return locations.map((location) =>
        location === nearbyLocation
          ? {
              ...location,
              competitions: [...location.competitions, competition],
            }
          : location,
      );
    }, [])
    .map((location) => ({
      ...location,
      competitions: location.competitions.toSorted(newestFirst),
    }));

export default function Map({ competitions, isLoading = false }: MapProps) {
  const [hoveredLocationKey, setHoveredLocationKey] = useState<string>();
  const [pickerLocationKey, setPickerLocationKey] = useState<string>();
  const [selectedCompetition, setSelectedCompetition] =
    useState<FlyoutCompetition | null>(null);

  // maplibre paints in WebGL and cannot resolve the CSS variables that Chakra
  //   tokens compile to, so the pin palette has to be read as literal colours.
  //   That rules out the `solid` tokens, which resolve to a variable reference,
  //   so these name the rungs that `brandSolid` points red and blue at.
  const [upcomingColor, pastColor, haloColor] = useToken("colors", [
    "red.600",
    "blue.700",
    "white",
  ]);

  const shownCompetitions = competitions
    .slice(0, MAP_DISPLAY_LIMIT)
    .filter((c) => !c.city.toLowerCase().includes("multiple"));

  const locations = groupIntoLocations(shownCompetitions);

  const competitionPins: FeatureCollection<Point> = {
    type: "FeatureCollection",
    features: locations.map((location) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: location.position.toArray(),
      },
      properties: {
        id: location.key,
        count: location.competitions.length,
        isOver: location.competitions.every((competition) =>
          hasPassedEndOfDay(competition.end_date),
        ),
      },
    })),
  };

  const locationAt = (event: MapLayerMouseEvent) =>
    locations.find(
      (location) => location.key === event.features?.[0]?.properties?.id,
    );

  const hoveredLocation = locations.find(
    (location) => location.key === hoveredLocationKey,
  );

  const pickerLocation = locations.find(
    (location) => location.key === pickerLocationKey,
  );

  const registerPinIcon = (event: MapEvent) => {
    const map = event.target;

    const addPin = (id: string, color: string) => {
      if (map.hasImage(id)) {
        return;
      }

      const pinIcon = new window.Image(PIN_ICON_SIZE, PIN_ICON_SIZE);

      pinIcon.onload = () =>
        map.addImage(id, pinIcon, { pixelRatio: PIN_ICON_PIXEL_RATIO });

      pinIcon.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pinIconSvg(color, haloColor))}`;
    };

    addPin(UPCOMING_PIN_ICON_ID, upcomingColor);
    addPin(PAST_PIN_ICON_ID, pastColor);
  };

  const trackHoveredPin = (event: MapLayerMouseEvent) =>
    setHoveredLocationKey(locationAt(event)?.key);

  const openCompetition = (competition: FlyoutCompetition) => {
    setPickerLocationKey(undefined);
    setSelectedCompetition(competition);
  };

  const openClickedLocation = (event: MapLayerMouseEvent) => {
    const location = locationAt(event);

    if (!location) {
      setPickerLocationKey(undefined);
      return;
    }

    const [firstCompetition, ...otherCompetitions] = location.competitions;

    if (otherCompetitions.length === 0) {
      openCompetition(firstCompetition);
    } else {
      setPickerLocationKey(location.key);
    }
  };

  return (
    <Box h="lg" w="full" position="relative">
      <Box
        hidden={!isLoading}
        position="absolute"
        top="0"
        insetX="0"
        zIndex="1"
      >
        <Loading />
      </Box>
      <MapContainer
        initialViewState={{ longitude: 0, latitude: 0, zoom: 2 }}
        mapStyle={TILE_STYLE}
        onLoad={registerPinIcon}
        onMouseMove={trackHoveredPin}
        onClick={openClickedLocation}
        interactiveLayerIds={[PIN_LAYER_ID]}
        cursor={hoveredLocation ? "pointer" : "grab"}
      >
        <Source id="competitions" type="geojson" data={competitionPins}>
          <Layer
            id={PIN_LAYER_ID}
            type="symbol"
            layout={PIN_LAYOUT}
            paint={{
              "text-color": haloColor,
              "text-translate": [0, -PIN_HEAD_CENTER_OFFSET],
            }}
          />
        </Source>
        {hoveredLocation && hoveredLocation.key !== pickerLocationKey && (
          <LocationPopup
            position={hoveredLocation.position}
            pinHeight={PIN_DISPLAY_SIZE}
            offset={POPUP_OFFSETS}
            maxWidth="none"
            closeButton={false}
            closeOnClick={false}
          >
            <CompetitionList competitions={hoveredLocation.competitions} />
          </LocationPopup>
        )}
        {pickerLocation && (
          <LocationPopup
            position={pickerLocation.position}
            pinHeight={PIN_DISPLAY_SIZE}
            offset={POPUP_OFFSETS}
            maxWidth="none"
            closeOnClick={false}
            onClose={() => setPickerLocationKey(undefined)}
          >
            <CompetitionPicker
              competitions={pickerLocation.competitions}
              onSelect={openCompetition}
            />
          </LocationPopup>
        )}
      </MapContainer>

      <FlyoutDrawer
        open={!!selectedCompetition}
        setOpen={() => setSelectedCompetition(null)}
        comp={selectedCompetition}
        isChampionship={
          (selectedCompetition?.championship_types?.length ?? 0) > 0
        }
      />
    </Box>
  );
}
