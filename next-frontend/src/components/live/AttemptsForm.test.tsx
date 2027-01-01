import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "@/components/ui/provider";
import type { LiveCompetitor } from "@/types/live";
import AttemptsForm from "./AttemptsForm";

const competitors = new Map<number, LiveCompetitor>([
  [1, { id: 1, registrant_id: 1, name: "Jane Doe" } as LiveCompetitor],
]);

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

vi.mock("@/lib/i18n/useI18n", () => ({
  useT: () => ({ t: (key: string) => key }),
}));

vi.mock("@/providers/RoundInfoProvider", () => ({
  useRoundInfo: () => ({
    id: "333-r1",
    format: "a",
    cutoff: null,
    state: "open",
    completed_competitors: 0,
    total_competitors: 1,
  }),
}));

vi.mock("@/providers/LiveResultProvider", () => ({
  useLiveResults: () => ({ competitors }),
}));

vi.mock("@/providers/LiveResultAdminProvider", () => ({
  useResultsAdmin: () => ({
    handleRegistrationIdChange: vi.fn(),
    handleSubmit: vi.fn(),
    attempts: [],
    hasChanges: false,
    handleAttemptChange: vi.fn(),
    registrationId: undefined,
    isPending: false,
    batchMode: false,
    setBatchMode: vi.fn(),
    batchCount: 0,
    submitBatch: vi.fn(),
  }),
}));

vi.mock("@/providers/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
}));

describe("AttemptsForm", () => {
  it("shows competitor suggestions when typing into the autofocused search", async () => {
    render(
      <Provider>
        <AttemptsForm autoFocus />
      </Provider>,
    );

    const input = screen.getByRole("combobox");
    await waitFor(() => expect(input).toHaveFocus());

    fireEvent.change(input, { target: { value: "Jane" } });

    expect(
      await screen.findByRole("option", { name: "(1) Jane Doe" }),
    ).toBeInTheDocument();
  });
});
