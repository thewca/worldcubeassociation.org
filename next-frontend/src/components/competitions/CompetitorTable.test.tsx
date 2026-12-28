import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { TFunction } from "i18next";
import { Provider } from "@/components/ui/provider";
import { components } from "@/types/openapi";
import CompetitorTable from "./CompetitorTable";

type Registration = components["schemas"]["RegistrationDataV2"];

const t = ((key: string) => key) as TFunction;

const makeRegistration = (id: number, name: string): Registration => ({
  id,
  registrant_id: id,
  user_id: id,
  user: {
    id,
    name,
    gender: "m",
    country_iso2: "US",
    wca_id: null,
  },
  competing: { event_ids: ["333"] },
});

const names = ["Zoe", "Émile", "Åsa", "Jose"];

function renderTable() {
  render(
    <Provider>
      <CompetitorTable
        eventIds={["333"]}
        registrations={names.map((name, index) =>
          makeRegistration(index + 1, name),
        )}
        setPsychSheetEvent={vi.fn()}
        t={t}
        competitionId="Test2026"
      />
    </Provider>,
  );
}

const expectNamesInOrder = (expectedNames: string[]) => {
  const nameNodes = expectedNames.map((name) => screen.getByText(name));

  nameNodes.slice(0, -1).forEach((node, index) => {
    expect(
      node.compareDocumentPosition(nameNodes[index + 1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });
};

describe("CompetitorTable", () => {
  it("sorts names with locale-aware collation", () => {
    renderTable();

    expectNamesInOrder(["Åsa", "Émile", "Jose", "Zoe"]);
  });

  it("sorts names descending on the second click", () => {
    renderTable();

    fireEvent.click(
      screen.getByRole("button", { name: "results.table_elements.name" }),
    );

    expectNamesInOrder(["Zoe", "Jose", "Émile", "Åsa"]);
  });
});
