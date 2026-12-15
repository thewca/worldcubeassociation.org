import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { DateTime } from "luxon";
import { Provider } from "@/components/ui/provider";
import type { components } from "@/types/openapi";
import CompetitorList from "./CompetitorList";
import Competitors from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/(competition)/competitors/page";
import LiveCompetitors from "@/app/(wca)/[locale]/(content-pages)/competitions/[competitionId]/live/competitors/page";

const mocks = vi.hoisted(() => ({
  getCompetitionInfo: vi.fn(),
  useQuery: vi.fn(),
}));

vi.mock("@/lib/wca/competitions/getCompetitionInfo", () => ({
  getCompetitionInfo: mocks.getCompetitionInfo,
}));

vi.mock("@/lib/wca/useAPI", () => ({
  default: () => ({ useQuery: mocks.useQuery }),
}));

vi.mock("@/lib/i18n/get18n", () => ({
  getT: async () => ({ t: (key: string) => key }),
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useT: () => ({ t: (key: string) => key }),
}));

vi.mock("@/lib/wca/permissions.server", () => ({
  default: async () => null,
}));

vi.mock("next/server", () => ({ connection: async () => {} }));

const competitionInfo: Pick<
  components["schemas"]["V1CompetitionInfo"],
  "id" | "events" | "start_date" | "end_date"
> = {
  id: "Test2026",
  events: { event_ids: ["333"], main_event_id: "333" },
  start_date: "2026-12-08",
  end_date: "2026-12-09",
};

const registrations: components["schemas"]["RegistrationDataV2"][] = [
  {
    id: 41,
    registrant_id: 1,
    user_id: 101,
    user: {
      id: 101,
      name: "Returning Competitor",
      gender: "m",
      country_iso2: "US",
      wca_id: "2020TEST01",
    },
    competing: { event_ids: ["333"] },
  },
  {
    id: 42,
    registrant_id: 2,
    user_id: 102,
    user: {
      id: 102,
      name: "New Competitor",
      gender: "f",
      country_iso2: "US",
      wca_id: null,
    },
    competing: { event_ids: ["333"] },
  },
];

async function renderList(isLiveResultsView = false) {
  const Page = isLiveResultsView ? LiveCompetitors : Competitors;
  const page = await Page({
    params: Promise.resolve({ competitionId: competitionInfo.id }),
  });
  const content = await CompetitorList(page.props);
  const html = renderToStaticMarkup(<Provider>{content}</Provider>);
  const container = document.createElement("div");
  container.innerHTML = html;

  return within(container);
}

describe("competitor list links", () => {
  beforeEach(() => {
    mocks.getCompetitionInfo.mockResolvedValue({ data: competitionInfo });
    mocks.useQuery.mockReturnValue({
      data: registrations,
      isPending: false,
      isError: false,
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["before", "2026-12-07T12:00:00Z"],
    ["during", "2026-12-08T12:00:00Z"],
    ["after", "2026-12-10T12:00:00Z"],
  ])(
    "keeps profile links on the normal list %s the competition",
    async (_, now) => {
      vi.spyOn(Date, "now").mockReturnValue(DateTime.fromISO(now).toMillis());
      const list = await renderList();

      expect(
        list.getByRole("link", { name: "Returning Competitor" }),
      ).toHaveAttribute("href", "/persons/2020TEST01");
      expect(list.getByText("New Competitor").closest("a")).toBeNull();
    },
  );

  it.each([
    ["Returning Competitor", 41],
    ["New Competitor", 42],
  ])("keeps the ILR result link for %s", async (name, registrationId) => {
    vi.spyOn(Date, "now").mockReturnValue(
      DateTime.fromISO("2026-12-08T12:00:00Z").toMillis(),
    );
    const list = await renderList(true);

    expect(list.getByRole("link", { name })).toHaveAttribute(
      "href",
      `/competitions/Test2026/live/competitors/${registrationId}`,
    );
  });
});
