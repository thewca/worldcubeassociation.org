import { beforeEach, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import HighlightsCard from "./HighlightsCard";

const mocks = vi.hoisted(() => ({
  getPodiums: vi.fn(),
  getCompetitionResults: vi.fn(),
}));

vi.mock("@/lib/wca/competitions/getPodiums", () => ({
  getPodiums: mocks.getPodiums,
}));
vi.mock("@/lib/wca/competitions/getCompetitionResults", () => ({
  getCompetitionResults: mocks.getCompetitionResults,
}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("@/lib/i18n/get18n", () => ({
  getT: async () => ({
    t: (key: string, values?: { event_name: string; result: string }) =>
      values ? [key, values.event_name, values.result].join(" ") : key,
  }),
}));

const winner = {
  id: 1,
  name: "Alex",
  wca_id: "2026TEST01",
  global_pos: 1,
  pos: 4,
  best: 605,
  average: 752,
};

const podium = {
  event_id: "333",
  format_id: "a",
  ranking_mode: "linked_round",
  results: [winner],
};

beforeEach(() => {
  mocks.getPodiums.mockResolvedValue({ data: [podium] });
  mocks.getCompetitionResults.mockResolvedValue({ data: [] });
});

async function renderHighlights(mainEventId: string | null = "333") {
  const content = await HighlightsCard({
    competitionId: "Test2026",
    mainEventId,
  });
  return render(<Provider>{content}</Provider>);
}

it("shows tied main event winners at their global positions with their averages", async () => {
  const tied = { ...winner, id: 2, name: "Blair", wca_id: "2026TEST02" };
  mocks.getPodiums.mockResolvedValue({
    data: [
      { ...podium, event_id: "222" },
      { ...podium, results: [winner, tied] },
    ],
  });
  const card = await renderHighlights();
  expect(card.getAllByText("1")).toHaveLength(2);
  expect(card.getAllByText("7.52")).toHaveLength(2);
  expect(card.getByRole("link", { name: "Blair" })).toHaveAttribute(
    "href",
    "/persons/2026TEST02",
  );
});

it("shows only placements for head-to-head finals", async () => {
  mocks.getPodiums.mockResolvedValue({
    data: [{ ...podium, format_id: "h", ranking_mode: "head_to_head" }],
  });
  const card = await renderHighlights();
  expect(card.getByText("Alex")).toBeInTheDocument();
  expect(card.queryByText("6.05")).toBeNull();
});

it("shows world and continental records from other events and earlier rounds without national records", async () => {
  mocks.getCompetitionResults.mockResolvedValue({
    data: [
      {
        event_id: "222",
        round_type_id: "1",
        results: [
          {
            ...winner,
            regional_single_record: "WR",
            regional_average_record: "AsR",
          },
          { ...winner, id: 2, name: "Casey", regional_single_record: "NR" },
        ],
      },
    ],
  });
  const card = await renderHighlights(null);
  expect(card.getByText(/records.wr/)).toBeInTheDocument();
  expect(card.getByText(/records.asr/)).toBeInTheDocument();
  expect(
    card.getByText(/regional_single_record events.222 6.05/),
  ).toBeInTheDocument();
  expect(
    card.getByText(/regional_average_record events.222 7.52/),
  ).toBeInTheDocument();
  expect(card.queryByText("Casey")).toBeNull();
});

it("omits the card when there is no main event or record", async () => {
  const card = await renderHighlights(null);
  expect(card.queryByText(/highlights/)).toBeNull();
});

it("labels the best single when a finalist did not finish an average", async () => {
  mocks.getPodiums.mockResolvedValue({
    data: [{ ...podium, results: [{ ...winner, average: -1 }] }],
  });
  const card = await renderHighlights();
  expect(card.getByText("common.single 6.05")).toBeInTheDocument();
});

it("explains when the main event had no winner", async () => {
  mocks.getPodiums.mockResolvedValue({ data: [] });
  const card = await renderHighlights();
  expect(card.getByText(/no_winner events.333/)).toBeInTheDocument();
});

it("groups records by WCA ID and distinguishes holders with the same name", async () => {
  mocks.getCompetitionResults.mockResolvedValue({
    data: [
      {
        event_id: "333",
        results: [
          {
            ...winner,
            regional_single_record: "WR",
            regional_average_record: "WR",
          },
          {
            ...winner,
            id: 2,
            wca_id: "2026TEST02",
            regional_single_record: "WR",
          },
        ],
      },
    ],
  });
  const card = await renderHighlights(null);
  expect(card.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Alex (2026TEST01)",
    "Alex (2026TEST02)",
  ]);
});
