import { DateTime } from "luxon";
import { formatDateRange } from "@/lib/dates/format";
import { extractFirstImageFromMarkdown } from "@/lib/markdown/extractFirstImageFromMarkdown";
import type { components } from "@/types/openapi";

type CompetitionPreviewInfo = Pick<
  components["schemas"]["V1CompetitionInfo"],
  | "name"
  | "information"
  | "start_date"
  | "end_date"
  | "location"
  | "venues"
  | "events"
>;

type CompetitionPreviewLabels = {
  multipleLocations: string;
  eventName: (eventId: string) => string;
};

export function getCompetitionPreviewImage(
  competition: Pick<CompetitionPreviewInfo, "name" | "information">,
) {
  const markdownImage = extractFirstImageFromMarkdown(competition.information);
  const markdownUrl = markdownImage?.url.trim();

  if (!markdownImage || !markdownUrl) return undefined;

  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  if (!URL.canParse(markdownUrl, baseUrl)) return undefined;

  const imageUrl = new URL(markdownUrl, baseUrl);

  return {
    url: imageUrl.toString(),
    alt: markdownImage.alt.trim() || competition.name,
  };
}

export function getCompetitionPreviewDate(
  competition: CompetitionPreviewInfo,
  locale: string,
) {
  const { start_date, end_date } = competition;

  if (start_date && end_date) {
    return formatDateRange(start_date, end_date, locale);
  }

  const date = start_date ?? end_date;

  if (!date) return "";

  return DateTime.fromISO(date).toLocaleString(
    { month: "long", day: "numeric", year: "numeric" },
    { locale },
  );
}

export function getCompetitionPreviewLocation(
  competition: CompetitionPreviewInfo,
  multipleCitiesLabel: string,
) {
  // WCA stores "Multiple cities" in location.city when a competition spans locations.
  const city =
    competition.location.city === "Multiple cities"
      ? multipleCitiesLabel
      : competition.location.city;
  const locationParts = [
    city,
    competition.location.country_iso2,
  ].filter((part) => part.length > 0);

  return locationParts.join(", ");
}

export function getCompetitionPreviewDescription(
  competition: CompetitionPreviewInfo,
  locale: string,
  labels: CompetitionPreviewLabels,
) {
  const date = getCompetitionPreviewDate(competition, locale);
  const location = getCompetitionPreviewLocation(
    competition,
    labels.multipleLocations,
  );
  const dateAndLocation = [date, location]
    .filter((part) => part.length > 0)
    .join(" · ");
  // Multi-city competitions have no single venue to show.
  const isMultipleCities = competition.location.city === "Multiple cities";
  const venue = isMultipleCities
    ? ""
    : competition.venues.length > 1
      ? labels.multipleLocations
      : competition.location.name;
  const eventNames = competition.events.event_ids.map(labels.eventName);

  return [dateAndLocation, venue, eventNames.join(", ")]
    .filter((line) => line.length > 0)
    .join("\n");
}
