import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import type { MyCompetitionRow } from "./TableCells";
import UpcomingCompetitionTable from "./UpcomingCompetitionTable";

vi.mock("@/lib/i18n/useI18n", () => ({
  useT: () => ({ t: (key: string) => key }),
}));

vi.mock("@/lib/i18n/LocaleProvider", () => ({
  useLocale: () => "en",
}));

vi.mock("@payloadcms/ui", () => ({
  WarningIcon: () => null,
}));

const baseCompetition: MyCompetitionRow = {
  id: "Test2026",
  name: "Test Competition 2026",
  short_display_name: "Test 2026",
  website: "https://www.worldcubeassociation.org/competitions/Test2026",
  url: "https://www.worldcubeassociation.org/competitions/Test2026",
  start_date: "2026-12-28",
  end_date: "2026-12-29",
  registration_open: "2026-12-01T00:00:00Z",
  registration_status: "open",
  city: "Test City",
  country_iso2: "US",
  "results_posted?": false,
  "report_posted?": false,
  "visible?": true,
  "confirmed?": true,
  "cancelled?": false,
  championships: [],
  formattedDateRange: "Dec 28 - 29, 2026",
  canAdminister: true,
  canViewReport: false,
  canEditReport: false,
};

function renderTable(competition: MyCompetitionRow) {
  render(
    <Provider>
      <UpcomingCompetitionTable
        competitions={[competition]}
        registrationStatusByCompetition={{ [competition.id]: "accepted" }}
      />
    </Provider>,
  );
}

describe("UpcomingCompetitionTable", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_WCA_FRONTEND_API_URL", "http://localhost:3000/");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("links Registrations to /edit/registrations for admins", () => {
    renderTable(baseCompetition);

    expect(
      screen.getByRole("link", {
        name: "competitions.my_competitions_table.registrations",
      }),
    ).toHaveAttribute(
      "href",
      "http://localhost:3000/competitions/Test2026/edit/registrations",
    );
  });

  it("hides the Registrations link for non-admins", () => {
    renderTable({ ...baseCompetition, canAdminister: false });

    expect(
      screen.queryByRole("link", {
        name: "competitions.my_competitions_table.registrations",
      }),
    ).toBeNull();
  });
});
