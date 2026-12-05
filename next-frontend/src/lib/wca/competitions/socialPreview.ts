import { DateTime } from "luxon";
import { formatDateRange } from "@/lib/dates/format";
import type {
  Image as MarkdownImage,
  Parent as MarkdownParent,
  Root,
} from "mdast";
import remarkParse from "remark-parse";
import { unified } from "unified";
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
  | "registration_info"
>;

type CompetitionPreviewLabels = {
  multipleLocations: string;
  noCompetitorLimit: string;
  eventName: (eventId: string) => string;
};

const markdownProcessor = unified().use(remarkParse);

const findFirstMarkdownImage = (
  parent: MarkdownParent,
): MarkdownImage | null => {
  for (const child of parent.children) {
    if (child.type === "image") return child;

    if ("children" in child) {
      const image = findFirstMarkdownImage(child);
      if (image) return image;
    }
  }

  return null;
};

export function extractLinkFromMarkdown(markdown: string | null) {
  if (!markdown) return null;

  const tree = markdownProcessor.parse(markdown) as Root;
  const image = findFirstMarkdownImage(tree);

  return image ? { url: image.url, alt: image.alt ?? "" } : null;
}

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

    if (
      (imageUrl.protocol !== "https:" && imageUrl.protocol !== "http:") ||
      imageUrl.username ||
      imageUrl.password
    ) {
      return null;
    }

    return {
      url: imageUrl.toString(),
      alt: markdownImage.alt.trim() || `${competition.name} competition image`,
    };
  } catch {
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
) {
  const locationParts = [
    competition.location.city,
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
  const city = getCompetitionPreviewLocation(competition);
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
  const competitorLimit = competition.registration_info.competitor_limit;

  return [
    dateAndCity,
    venue,
    eventNames.join(", "),
    competitorLimit === null
      ? labels.noCompetitorLimit
      : new Intl.NumberFormat(locale).format(competitorLimit),
  ]
    .filter((line) => line.length > 0)
    .join("\n");
}
