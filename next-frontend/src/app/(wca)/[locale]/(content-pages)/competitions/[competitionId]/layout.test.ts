import { describe, expect, it, vi } from "vitest";
import { generateMetadata } from "./layout";

vi.mock("@/providers/ConfirmProvider", () => ({ default: () => null }));
vi.mock("@/assets/og-wca-logo.png", () => ({ default: { src: "/logo.png" } }));
vi.mock("@/lib/i18n/get18n", () => ({
  getT: () => ({
    lng: "fr",
    t: (key: string) =>
      ({
        "events.333": "Cube 3x3x3",
        "events.222": "Cube 2x2x2",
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
  start_date: "2027-02-13",
  end_date: "2027-02-13",
  information: "![Paris](https://example.org/paris.png)",
  location: {
    city: "Paris",
    country_iso2: "FR",
    name: "[Salle A](https://example.org)",
  },
  venues: [{ name: "Salle A" }],
  events: { event_ids: ["333", "222"] },
};

function metadata() {
  return generateMetadata({
    params: Promise.resolve({ competitionId: "ParisOpen2027" }),
  });
}

describe("competition metadata", () => {
  it("shares the localized description and banner across both cards", async () => {
    getInfo.mockResolvedValueOnce({ data: competition });
    const result = await metadata();
    const preview = {
      title: competition.name,
      description: "13 févr. 2027 · Paris, FR\nSalle A\nCube 3x3x3, Cube 2x2x2",
      images: [{ url: "https://example.org/paris.png", alt: "Paris" }],
    };
    expect(result.openGraph).toMatchObject(preview);
    expect(result.twitter).toMatchObject({
      ...preview,
      card: "summary_large_image",
    });
    expect(result.description).toBe(preview.description);
    expect(result.title).toBe(competition.name);
  });

  it("leaves subpage URLs to the current route", async () => {
    getInfo.mockResolvedValueOnce({ data: competition });
    const result = await metadata();
    expect(result.alternates?.canonical).toBeUndefined();
    expect(result.openGraph).not.toHaveProperty("url");
  });

  it("uses the localized WCA logo when information is missing", async () => {
    getInfo.mockResolvedValueOnce({
      data: { ...competition, information: null },
    });
    const result = await metadata();
    expect(result.openGraph?.images).toEqual([
      { url: "/logo.png", alt: "Logo WCA" },
    ]);
    expect(result.twitter?.images).toEqual(result.openGraph?.images);
  });

  it.each([{ error: "Not found" }, { data: null }])(
    "omits preview tags for an unavailable competition (%j)",
    async (response) => {
      getInfo.mockResolvedValueOnce(response);
      expect(await metadata()).toEqual({ title: "Competition Not Found" });
    },
  );

  it.each(["Multiple cities", "Multiple Cities", " MULTIPLE CITIES "])(
    "shows the translated location once for %s",
    async (city) => {
      getInfo.mockResolvedValueOnce({
        data: {
          ...competition,
          location: { ...competition.location, city, country_iso2: "XW" },
          venues: [{ name: "Salle A" }, { name: "Salle B" }],
          events: { event_ids: [] },
        },
      });
      expect((await metadata()).description).toBe(
        "13 févr. 2027 · Plusieurs lieux, XW",
      );
    },
  );

  it("keeps the city for multiple venues and omits missing dates", async () => {
    getInfo.mockResolvedValueOnce({
      data: {
        ...competition,
        start_date: null,
        end_date: null,
        venues: [{ name: "Salle A" }, { name: "Salle B" }],
      },
    });
    expect((await metadata()).description).toBe(
      "Paris, FR\nPlusieurs lieux\nCube 3x3x3, Cube 2x2x2",
    );
  });

  it.each(["start_date", "end_date"])(
    "uses the remaining date without %s",
    async (key) => {
      getInfo.mockResolvedValueOnce({ data: { ...competition, [key]: null } });
      expect((await metadata()).description).toMatch(
        /^13 février 2027 · Paris, FR/,
      );
    },
  );
});
