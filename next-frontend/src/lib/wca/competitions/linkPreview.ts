import { DateTime } from "luxon";
import { formatDateRange } from "@/lib/dates/format";
import { extractLinkFromMarkdown } from "@/lib/markdown/extractLinkFromMarkdown";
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
  const markdownImage = extractLinkFromMarkdown(competition.information);
  const markdownUrl = markdownImage?.url.trim();

  if (!markdownImage || !markdownUrl) return null;

  try {
    const imageUrl = new URL(
      markdownUrl,
      process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    );

    return {
      url: imageUrl.toString(),
      alt: markdownImage.alt.trim() || competition.name,
    };
  } catch {
    // Treat malformed URLs as a missing competition image so metadata uses the WCA logo.
    return null;
  }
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
  multipleCitiesLabel = "Multiple cities",
) {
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
  const city = getCompetitionPreviewLocation(
    competition,
    labels.multipleLocations,
  );
  const dateAndCity = [date, city]
    .filter((part) => part.length > 0)
    .join(" · ");
  const isMultipleCities = competition.location.city === "Multiple cities";
  const venue = isMultipleCities
    ? ""
    : competition.venues.length > 1
      ? labels.multipleLocations
      : competition.location.name;
  const eventNames = competition.events.event_ids.map(labels.eventName);

  return [dateAndCity, venue, eventNames.join(", ")]
    .filter((line) => line.length > 0)
    .join("\n");
}
