import { describe, expect, it, vi } from "vitest";
import { languages } from "@/lib/i18n/settings";
import { generateMetadata } from "./layout";

vi.mock("@/providers/ConfirmProvider", () => ({ default: () => null }));
vi.mock("@/assets/og-wca-logo.png", () => ({ default: { src: "/logo.png" } }));
const getLanguage = vi.hoisted(() => vi.fn(() => "fr"));
vi.mock("@/lib/i18n/get18n", () => ({
  getT: () => ({
    lng: getLanguage(),
    t: (key: string) =>
      ({
        "events.333": "Cube 3x3x3",
        "competitions.competition_info.multiple_locations": "Plusieurs lieux",
        "logo.title": "Logo WCA",
      })[key],
  }),
}));

const getInfo = vi.hoisted(() => vi.fn());
vi.mock("@/lib/wca/competitions/getCompetitionInfo", () => ({
  getCompetitionInfo: getInfo,
}));

const competition = {
  name: "Paris Open",
  start_date: "2027-02-03",
  end_date: "2027-02-03",
  information: null,
  location: {
    city: "Paris",
    country_iso2: "FR",
    name: "[Salle A](https://example.org)",
  },
  venues: [],
  events: { event_ids: ["333"] },
};

function metadata() {
  return generateMetadata({
    params: Promise.resolve({ competitionId: "ParisOpen2027" }),
  });
}

describe("competition metadata", () => {
  it("localizes the date and events, strips venue links and preserves subpage URLs", async () => {
    getInfo.mockResolvedValueOnce({ data: competition });
    const result = await metadata();
    expect(result.description).toMatch(
      /^0?3 févr\. 2027 · Paris, FR\nSalle A\nCube 3x3x3$/,
    );
    expect(result.alternates).toBeUndefined();
    expect(result.openGraph).not.toHaveProperty("url");
    expect(result.openGraph?.images).toEqual([
      { url: "/logo.png", alt: "Logo WCA" },
    ]);
    expect(result.twitter?.images).toEqual(result.openGraph?.images);
  });

  it.each(["Multiple cities", "Multiple Cities", " MULTIPLE CITIES "])(
    "uses the location label once for %s",
    async (city) => {
      getInfo.mockResolvedValueOnce({
        data: {
          ...competition,
          location: { ...competition.location, city, country_iso2: "XW" },
          venues: [{}, {}],
        },
      });
      expect((await metadata()).description).toMatch(
        /^0?3 févr\. 2027 · Plusieurs lieux, XW\nCube 3x3x3$/,
      );
    },
  );

  it.each(languages)(
    "formats a multi-city date range in %s",
    async (locale) => {
      getLanguage.mockReturnValueOnce(locale);
      getInfo.mockResolvedValueOnce({
        data: {
          ...competition,
          start_date: "2026-12-31",
          end_date: "2027-01-02",
          location: { ...competition.location, city: "Multiple Cities" },
          events: { event_ids: [] },
        },
      });
      const date = new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "2-digit",
        year: "numeric",
      }).formatRange(new Date(2026, 11, 31), new Date(2027, 0, 2));
      const result = await metadata();
      expect(result.description).toBe(`${date} · Plusieurs lieux, FR`);
      expect(result.openGraph?.description).toBe(result.description);
      expect(result.twitter?.description).toBe(result.description);
    },
  );

  it("keeps a single city with multiple venues and no dates", async () => {
    getInfo.mockResolvedValueOnce({
      data: {
        ...competition,
        start_date: null,
        end_date: null,
        venues: [{}, {}],
      },
    });
    expect((await metadata()).description).toBe(
      "Paris, FR\nPlusieurs lieux\nCube 3x3x3",
    );
  });

  it.each(["start_date", "end_date"])("handles a missing %s", async (key) => {
    getInfo.mockResolvedValueOnce({ data: { ...competition, [key]: null } });
    expect((await metadata()).description).toBe(
      "3 février 2027 · Paris, FR\nSalle A\nCube 3x3x3",
    );
  });

  it("uses the competition name for an inline image without alt text", async () => {
    getInfo.mockResolvedValueOnce({
      data: {
        ...competition,
        information: "![](https://example.org/banner.png)",
      },
    });
    expect((await metadata()).twitter?.images).toEqual([
      { url: "https://example.org/banner.png", alt: "Paris Open" },
    ]);
  });

  it("uses the first referenced image and its alt text", async () => {
    getInfo.mockResolvedValueOnce({
      data: {
        ...competition,
        information:
          "![Paris][banner]\n\n![Other](https://example.org/other.png)\n\n[banner]: https://example.org/paris.png",
      },
    });
    expect((await metadata()).openGraph?.images).toEqual([
      { url: "https://example.org/paris.png", alt: "Paris" },
    ]);
  });

  it.each(["mailto:info@example.org", "data:text/plain,abc", "https://["])(
    "falls back to the logo for %s",
    async (url) => {
      getInfo.mockResolvedValueOnce({
        data: { ...competition, information: `![Banner](${url})` },
      });
      expect((await metadata()).twitter?.images).toEqual([
        { url: "/logo.png", alt: "Logo WCA" },
      ]);
    },
  );
});
