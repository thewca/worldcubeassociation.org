import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import CompetitionHighlights from "./CompetitionHighlights";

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
vi.mock("@/lib/i18n/get18n", async () => {
  const { createInstance } = await import("i18next");
  const { initReactI18next } = await import("react-i18next");
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    lng: "en",
    resources: {
      en: {
        translation: {
          "competitions.competition_info.average": "an average",
          "competitions.competition_info.single": "a single solve",
          "common.solve_time.unit_seconds": "seconds",
          "competitions.competition_info.winner":
            "%{winner} won %{result_sentence} in %{event_name}.",
          "competitions.competition_info.h2h_winner":
            "%{winner} won the Head-to-Head finals.",
          "competitions.competition_info.result_sentence":
            "with %{a_win_by_word} of %{result}",
          "competitions.competition_info.no_winner":
            "No winner in %{event_name}",
          "competitions.competition_info.regional_single_record":
            "%{event_name} %{result} (single)",
          "competitions.competition_info.regional_average_record":
            "%{event_name} %{result} (average)",
        },
      },
    },
    interpolation: { prefix: "%{", suffix: "}", escapeValue: false },
  });
  return { getT: async () => ({ t: i18n.getFixedT("en"), lng: "en" }) };
});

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
  const content = await CompetitionHighlights({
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
  expect(card.container).toHaveTextContent(
    "Alex and Blair won with an average of 7.52 seconds",
  );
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
  expect(card.container).toHaveTextContent("Alex won the Head-to-Head finals.");
  expect(card.container).not.toHaveTextContent("6.05");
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
  expect(card.getByText(/events.222 6.05 \(single\)/)).toBeInTheDocument();
  expect(card.getByText(/events.222 7.52 \(average\)/)).toBeInTheDocument();
  expect(card.queryByText("Casey")).toBeNull();
});

it("omits the divider when there is no main event or record", async () => {
  const card = await renderHighlights(null);
  expect(card.queryByRole("separator")).toBeNull();
});

it("labels the best single when a finalist did not finish an average", async () => {
  mocks.getPodiums.mockResolvedValue({
    data: [{ ...podium, results: [{ ...winner, average: -1 }] }],
  });
  const card = await renderHighlights();
  expect(card.container).toHaveTextContent("a single solve of 6.05 seconds");
});

it("explains when the main event had no winner", async () => {
  mocks.getPodiums.mockResolvedValue({ data: [] });
  const card = await renderHighlights();
  expect(card.getByText(/No winner in events.333/)).toBeInTheDocument();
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

it("places the divider before records and the main event podium last", async () => {
  mocks.getCompetitionResults.mockResolvedValue({
    data: [
      {
        event_id: "222",
        results: [{ ...winner, regional_single_record: "WR" }],
      },
    ],
  });
  const section = await renderHighlights();
  expect(section.getByRole("separator")).toAppearBefore(
    section.getByText(/records.wr/),
  );
  expect(section.getByText(/records.wr/)).toAppearBefore(
    section.getByText(/events.333/),
  );
});

it("starts expanded and lets the reader hide and reopen highlights", async () => {
  const section = await renderHighlights();
  const trigger = section.getByRole("button");
  expect(trigger).toHaveAttribute("data-state", "open");
  fireEvent.click(trigger);
  await waitFor(() => expect(trigger).toHaveAttribute("data-state", "closed"));
  fireEvent.click(trigger);
  await waitFor(() => expect(trigger).toHaveAttribute("data-state", "open"));
});
