import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getT } from "@/lib/i18n/get18n";
import { getCompetitionInfo } from "@/lib/wca/competitions/getCompetitionInfo";
import events from "@/lib/wca/data/events";
import {
  competitionPreviewImageSize,
  getCompetitionPreviewDate,
  getCompetitionPreviewImage,
  getCompetitionPreviewLocation,
  isWcaCompetitionImageUrl,
} from "@/lib/wca/competitions/socialPreview";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const WCA_STORAGE_REDIRECT_HOST = "s3.us-west-2.amazonaws.com";
const WCA_STORAGE_BUCKET_PATH = "/www.worldcubeassociation.org/";
const PREVIEW_DETAIL_FONT_SIZE = 18;
const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const cubeRows = [
  ["#ffffff", "#ffd313", "#c62535"],
  ["#0051ba", "#029347", "#ff5800"],
  ["#ffd313", "#ffffff", "#0051ba"],
];
const associationName = "WORLD CUBE ASSOCIATION";
const associationDomain = "WORLDCUBEASSOCIATION.ORG";

function translateOrFallback(
  translate: (key: string) => string,
  key: string,
  fallback: string,
) {
  const translation = translate(key);

  return translation === key ? fallback : translation;
}

async function readResponseImage(response: Response) {
  const contentType = response.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  const contentLength = Number(response.headers.get("content-length"));

  if (
    !contentType ||
    !SUPPORTED_IMAGE_TYPES.has(contentType) ||
    (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES)
  ) {
    await response.body?.cancel();
    return null;
  }

  const reader = response.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return null;
    }

    chunks.push(value);
  }

  const image = Buffer.concat(
    chunks.map((chunk) => Buffer.from(chunk)),
    totalBytes,
  );

  return `data:${contentType};base64,${image.toString("base64")}`;
}

async function fetchWcaCompetitionImage(imageUrl: string) {
  if (!isWcaCompetitionImageUrl(imageUrl)) return null;

  let currentUrl = new URL(imageUrl);

  try {
    for (let redirectCount = 0; redirectCount <= 2; redirectCount += 1) {
      const response = await fetch(currentUrl, {
        headers: { Accept: [...SUPPORTED_IMAGE_TYPES].join(",") },
        redirect: "manual",
        signal: AbortSignal.timeout(5_000),
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        await response.body?.cancel();

        if (!location || redirectCount === 2) return null;

        const nextUrl = new URL(location, currentUrl);
        const isAllowedHost =
          isWcaCompetitionImageUrl(nextUrl.toString()) ||
          (nextUrl.protocol === "https:" &&
            nextUrl.hostname === WCA_STORAGE_REDIRECT_HOST &&
            nextUrl.pathname.startsWith(WCA_STORAGE_BUCKET_PATH));

        if (!isAllowedHost || nextUrl.username || nextUrl.password) return null;

        currentUrl = nextUrl;
        continue;
      }

      if (!response.ok) {
        await response.body?.cancel();
        return null;
      }

      return readResponseImage(response);
    }
  } catch {
    return null;
  }

  return null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ competitionId: string }> },
) {
  // The image is generated per request, and Luxon needs the current time to format dates.
  await connection();

  const { competitionId } = await params;
  const { t, lng } = await getT();
  const { data: competitionInfo } = await getCompetitionInfo(competitionId);
  const informationImage = competitionInfo
    ? getCompetitionPreviewImage(competitionInfo)
    : null;
  const logoImageData = informationImage
    ? await fetchWcaCompetitionImage(informationImage.url)
    : null;
  const title = competitionInfo?.name ?? "World Cube Association";
  const date = competitionInfo
    ? getCompetitionPreviewDate(competitionInfo, lng)
    : "";
  const location = competitionInfo
    ? getCompetitionPreviewLocation(competitionInfo)
    : "";
  const eventNames =
    competitionInfo?.events.event_ids.map(
      (eventId) => events.byId[eventId]?.name ?? eventId,
    ) ?? [];
  const venueNames =
    competitionInfo?.venues
      .map(({ name }) => name.trim())
      .filter((name) => name.length > 0) ?? [];
  const venue =
    venueNames.length === 1
      ? venueNames[0]
      : venueNames.length > 1
        ? competitionInfo?.location.name || "Multiple locations"
        : (competitionInfo?.location.name ?? "");
  const competitorLimit = competitionInfo?.registration_info.competitor_limit;
  const competitorLimitText =
    competitorLimit === undefined
      ? ""
      : competitorLimit === null
        ? "No limit"
        : new Intl.NumberFormat(lng).format(competitorLimit);
  const previewDetails = [
    {
      label: translateOrFallback(
        t,
        "competitions.competition_info.events",
        "Events",
      ),
      value: eventNames.join(", "),
    },
    {
      label: translateOrFallback(
        t,
        "competitions.competition_info.venue",
        "Venue",
      ),
      value: venue,
    },
    {
      label: translateOrFallback(
        t,
        "competitions.competition_info.competitor_limit",
        "Competitor limit",
      ),
      value: competitorLimitText,
    },
  ].filter(({ value }) => value.length > 0);
  const titleFontSize = title.length > 48 ? 44 : title.length > 32 ? 50 : 58;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "54px 64px",
        backgroundColor: "#171927",
        color: "#ffffff",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div
          style={{
            width: 46,
            height: 46,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 3,
            padding: 5,
            borderRadius: 9,
            backgroundColor: "#282d43",
          }}
        >
          {cubeRows.map((row, rowIndex) => (
            <div key={rowIndex} style={{ display: "flex", gap: 3 }}>
              {row.map((color, cellIndex) => (
                <div
                  key={`${rowIndex}-${cellIndex}`}
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 2,
                    backgroundColor: color,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div
          style={{
            color: "#d4d8e9",
            fontSize: 19,
            fontWeight: 700,
            letterSpacing: 2,
          }}
        >
          {associationName}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            minWidth: 0,
          }}
        >
          <div
            style={{
              fontSize: titleFontSize,
              fontWeight: 700,
              lineHeight: 1.08,
              maxHeight: 205,
              overflow: "hidden",
            }}
          >
            {title}
          </div>
          {date && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                marginTop: 26,
                color: "#c3c8dc",
                fontSize: 22,
              }}
            >
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: "#ffd313",
                }}
              />
              <span>{date}</span>
            </div>
          )}
          {location && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                marginTop: date ? 10 : 26,
                color: "#c3c8dc",
                fontSize: 22,
              }}
            >
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: "#ffd313",
                }}
              />
              <span>{location}</span>
            </div>
          )}
          {previewDetails.map(({ label, value }) => (
            <div
              key={label}
              style={{
                display: "flex",
                gap: 8,
                marginTop: 10,
                color: "#c3c8dc",
                fontSize: PREVIEW_DETAIL_FONT_SIZE,
                lineHeight: 1.25,
              }}
            >
              <span style={{ color: "#d4d8e9", fontWeight: 700 }}>
                {label}:
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  maxHeight: 54,
                  overflow: "hidden",
                }}
              >
                {value}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            width: logoImageData ? 340 : 280,
            height: logoImageData ? 420 : 280,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: logoImageData ? 14 : 0,
            borderRadius: logoImageData ? 24 : 32,
            backgroundColor: logoImageData ? "#ffffff" : "#242a40",
            border: logoImageData ? "2px solid #ffffff" : "2px solid #343b58",
          }}
        >
          {logoImageData ? (
            <img
              src={logoImageData}
              alt={informationImage?.alt ?? ""}
              width={312}
              height={392}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              {cubeRows.map((row, rowIndex) => (
                <div key={rowIndex} style={{ display: "flex", gap: 9 }}>
                  {row.map((color, cellIndex) => (
                    <div
                      key={`${rowIndex}-${cellIndex}`}
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 13,
                        backgroundColor: color,
                        boxShadow: "0 5px 12px rgba(0, 0, 0, 0.2)",
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          color: "#9098b4",
          fontSize: 16,
          letterSpacing: 1.5,
        }}
      >
        <span>{associationDomain}</span>
      </div>
    </div>,
    competitionPreviewImageSize,
  );
}
