import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { competitionStatus } from "./getCompetitionMenuData";

describe("competitionStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T18:00:00Z"));
  });

  afterEach(() => vi.useRealTimers());

  it("treats a competition on its last day as ongoing while results are not posted", () => {
    const status = competitionStatus({
      start_date: "2026-12-26",
      end_date: "2026-12-26",
      status: "results_pending",
    });

    expect(status).toEqual({
      hasEnded: false,
      isOngoing: true,
      isAwaitingResults: false,
    });
  });

  it("treats a competition on its last day as ended once results are posted", () => {
    const status = competitionStatus({
      start_date: "2026-12-26",
      end_date: "2026-12-26",
      status: "results_posted",
    });

    expect(status).toEqual({
      hasEnded: true,
      isOngoing: false,
      isAwaitingResults: false,
    });
  });

  it("awaits results for a competition that ended without posted results", () => {
    const status = competitionStatus({
      start_date: "2026-12-25",
      end_date: "2026-12-25",
      status: "results_pending",
    });

    expect(status).toEqual({
      hasEnded: true,
      isOngoing: false,
      isAwaitingResults: true,
    });
  });
});
