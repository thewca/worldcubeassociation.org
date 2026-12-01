// Same URL as `link_to_google_maps_place` in the Rails `ApplicationHelper`.
export const googleMapsPlaceUrl = (
  latitudeDegrees: number,
  longitudeDegrees: number,
) => `https://www.google.com/maps/place/${latitudeDegrees},${longitudeDegrees}`;
