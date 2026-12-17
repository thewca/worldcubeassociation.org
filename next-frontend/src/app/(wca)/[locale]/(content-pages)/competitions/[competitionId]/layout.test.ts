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

  it("omits the venue for a multi-city competition", async () => {
    getInfo.mockResolvedValueOnce({
      data: {
        ...competition,
        location: { ...competition.location, city: "Multiple cities" },
        venues: [{}, {}],
      },
    });
    expect((await metadata()).description).toMatch(
      /Plusieurs lieux, FR\nCube 3x3x3$/,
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
