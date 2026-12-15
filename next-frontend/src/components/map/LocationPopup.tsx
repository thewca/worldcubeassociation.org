"use client";

import { Popup, useMap } from "react-map-gl/maplibre";
import type { PopupInstance, PopupProps } from "react-map-gl/maplibre";
import type { LngLat, PositionAnchor } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

interface LocationPopupProps extends Omit<
  PopupProps,
  "longitude" | "latitude" | "anchor"
> {
  position: LngLat;
  pinHeight: number;
}

// maplibre only flips a popup between above and below its point, and keeps it
//   above when it fits neither, so a long list near the middle of the map gets
//   cut off. In that case the popup opens beside the pin, towards the wider side.
export default function LocationPopup({
  position,
  pinHeight,
  children,
  ...popupProps
}: LocationPopupProps) {
  const { current: map } = useMap();
  const popupRef = useRef<PopupInstance>(null);
  const [anchor, setAnchor] = useState<PositionAnchor>();

  useEffect(() => {
    if (!map) {
      return undefined;
    }

    const chooseAnchor = () => {
      const popupElement = popupRef.current?.getElement();

      if (!popupElement) {
        return;
      }

      const popupHeight = popupElement.offsetHeight;
      const { clientWidth: mapWidth, clientHeight: mapHeight } =
        map.getContainer();
      const pinPoint = map.project(position);

      const fitsAbove = pinPoint.y - pinHeight >= popupHeight;
      const fitsBelow = mapHeight - pinPoint.y >= popupHeight;

      if (fitsAbove || fitsBelow) {
        setAnchor(undefined);
      } else if (pinPoint.x > mapWidth / 2) {
        setAnchor("right");
      } else {
        setAnchor("left");
      }
    };

    chooseAnchor();
    map.on("moveend", chooseAnchor);

    return () => {
      map.off("moveend", chooseAnchor);
    };
  }, [map, position, pinHeight]);

  return (
    <Popup
      ref={popupRef}
      longitude={position.lng}
      latitude={position.lat}
      anchor={anchor}
      {...popupProps}
    >
      {children}
    </Popup>
  );
}
