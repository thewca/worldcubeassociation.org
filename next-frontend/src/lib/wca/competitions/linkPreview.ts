import { formatDateRange, parseCompetitionDate } from "@/lib/dates/format";
import {
  extractFirstImageFromMarkdown,
  markdownToPlainText,
} from "@/lib/markdown/parseMarkdown";
import type { components } from "@/types/openapi";

type CompetitionPreviewInfo = components["schemas"]["V1CompetitionInfo"];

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
  if (!["http:", "https:"].includes(imageUrl.protocol)) return undefined;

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

  return parseCompetitionDate(date).toLocaleString(
    { month: "long", day: "numeric", year: "numeric" },
    { locale },
  );
}

export function getCompetitionPreviewDescription(
  competition: CompetitionPreviewInfo,
  locale: string,
  labels: CompetitionPreviewLabels,
) {
  const date = getCompetitionPreviewDate(competition, locale);
  const { city, country_iso2 } = competition.location;
  // The API returns both "Multiple cities" and "Multiple Cities".
  const isMultipleCities = city.trim().toLowerCase() === "multiple cities";
  const location = [
    isMultipleCities ? labels.multipleLocations : city,
    country_iso2,
  ]
    .filter((part) => part.length > 0)
    .join(", ");
  const dateAndLocation = [date, location]
    .filter((part) => part.length > 0)
    .join(" · ");
  // Multi-city competitions have no single venue to show.
  const venue = isMultipleCities
    ? ""
    : competition.venues.length > 1
      ? labels.multipleLocations
      : markdownToPlainText(competition.location.name);
  const eventNames = competition.events.event_ids.map(labels.eventName);

  return [dateAndLocation, venue, eventNames.join(", ")]
    .filter((line) => line.length > 0)
    .join("\n");
}
