import { DateTime } from "luxon";
import { formatDateRange } from "@/lib/dates/format";
import type { components } from "@/types/openapi";

type CompetitionPreviewInfo = Pick<
  components["schemas"]["V1CompetitionInfo"],
  "name" | "information" | "start_date" | "end_date" | "location"
>;

export const competitionPreviewImageSize = {
  width: 1200,
  height: 630,
} as const;

const WCA_COMPETITION_IMAGE_HOSTS = new Set([
  "worldcubeassociation.org",
  "www.worldcubeassociation.org",
  "staging.worldcubeassociation.org",
]);

export function isWcaCompetitionImageUrl(imageUrl: string) {
  try {
    const url = new URL(imageUrl);

    return (
      url.protocol === "https:" && WCA_COMPETITION_IMAGE_HOSTS.has(url.hostname)
    );
  } catch {
    return false;
  }
}

export function getCompetitionPreviewImage(
  competition: Pick<CompetitionPreviewInfo, "name" | "information">,
) {
  const markdownImage = competition.information?.match(
    /!\[([^\]]*)\]\((.*?)\)/,
  );
  const markdownUrl = markdownImage?.[2]
    ?.trim()
    .replace(/\s+["'][^"']*["']$/, "")
    .replace(/^<|>$/g, "");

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
      alt: markdownImage[1].trim() || `${competition.name} competition image`,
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
) {
  return [
    getCompetitionPreviewDate(competition, locale),
    getCompetitionPreviewLocation(competition),
  ]
    .filter((part) => part.length > 0)
    .join(" · ");
}
