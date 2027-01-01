import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import BulkQuitButton from "./BulkQuitButton";

const mocks = vi.hoisted(() => ({ bulkQuit: vi.fn() }));

vi.mock("@/lib/wca/useAPI", () => ({
  default: () => ({
    useMutation: () => ({ mutate: mocks.bulkQuit, isPending: false }),
  }),
}));

vi.mock("@/lib/i18n/useI18n", async () => {
  const { getCollator } = await import("@/lib/i18n/collation");
  return {
    useT: () => ({ t: (key: string) => key, collator: getCollator("en") }),
  };
});

vi.mock("@/providers/LiveResultAdminProvider", () => ({
  useResultsAdmin: () => ({ batchAttemptsByRegistrationId: new Map() }),
}));

vi.mock("@/providers/LiveResultProvider", () => ({
  useLiveResults: () => ({
    pendingLiveResults: [],
    competitors: new Map([
      [101, { id: 101, registrant_id: 1, name: "Zoe" }],
      [102, { id: 102, registrant_id: 2, name: "Jérôme" }],
      [103, { id: 103, registrant_id: 3, name: "Has Results" }],
      [112, { id: 112, registrant_id: 12, name: "Adam" }],
    ]),
    liveResultsByRegistrationId: {
      101: [{ attempts: [] }],
      102: [{ attempts: [] }],
      103: [{ attempts: [{ attempt_number: 1, value: 1000 }] }],
      112: [{ attempts: [] }],
    },
  }),
}));

const openDialog = async () => {
  render(
    <Provider>
      <BulkQuitButton competitionId="Test2026" roundId="333-r1" />
    </Provider>,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "competitions.live.admin.quit.bulk.menu",
    }),
  );
  return screen.findByRole("combobox");
};

const search = (input: HTMLElement, text: string) => {
  input.focus();
  fireEvent.change(input, { target: { value: text } });
};

const markWithKeyboard = async (
  input: HTMLElement,
  text: string,
  name: string,
) => {
  search(input, text);
  await waitFor(() =>
    expect(
      screen.getByRole("option", { name: new RegExp(name) }),
    ).toHaveAttribute("data-highlighted"),
  );
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name })).toBeChecked(),
  );
};

describe("BulkQuitButton", () => {
  beforeEach(() => {
    mocks.bulkQuit.mockClear();
  });

  it("sorts competitors by name by default", async () => {
    await openDialog();

    const names = screen
      .getAllByRole("checkbox")
      .map((checkbox) => checkbox.closest("label")?.getAttribute("aria-label"));

    expect(names.slice(1)).toEqual(["Adam", "Jérôme", "Zoe"]);
  });

  it("marks competitors by name or ID using only the keyboard", async () => {
    const input = await openDialog();

    await markWithKeyboard(input, "jerome", "Jérôme");
    await waitFor(() => expect(input).toHaveValue(""));
    expect(input).toHaveFocus();

    await markWithKeyboard(input, "1", "Zoe");
    expect(screen.getByRole("checkbox", { name: "Jérôme" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Adam" })).not.toBeChecked();

    fireEvent.click(
      screen.getByRole("button", {
        name: "competitions.live.admin.quit.quit_confirm",
      }),
    );
    expect(mocks.bulkQuit).toHaveBeenCalledWith(
      expect.objectContaining({ body: { registration_ids: [101, 102] } }),
    );
  });

  it("removes marked competitors from the search options", async () => {
    const input = await openDialog();

    await markWithKeyboard(input, "zoe", "Zoe");
    search(input, "zoe");

    expect(
      await screen.findByText("search_results.index.not_found.generic"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("says when all competitors are marked for quitting", async () => {
    const input = await openDialog();

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "competitions.live.admin.quit.bulk.select_all",
      }),
    );
    search(input, "a");

    expect(
      await screen.findByText("competitions.live.admin.quit.bulk.all_marked"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("does not offer competitors who are not eligible for quitting", async () => {
    const input = await openDialog();

    search(input, "Has Results");

    expect(
      await screen.findByText("search_results.index.not_found.generic"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
});
