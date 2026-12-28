import { describe, expect, it } from "vitest";
import { createFilterState } from "./filterUtils";

describe("createFilterState", () => {
  it("sorts ascending by start date for upcoming competitions without a sort param", () => {
    const state = createFilterState(new URLSearchParams());

    expect(state.sort).toBe("start_date");
  });

  it("sorts descending by start date for past competitions without a sort param", () => {
    const state = createFilterState(new URLSearchParams("state=past"));

    expect(state.sort).toBe("-start_date");
  });

  it("keeps an explicit sort param", () => {
    const state = createFilterState(
      new URLSearchParams("state=past&sort=start_date"),
    );

    expect(state.sort).toBe("start_date");
  });
});
