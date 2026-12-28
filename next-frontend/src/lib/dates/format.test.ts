import { expect, it, vi } from "vitest";
import { formatDateRange } from "./format";

it("formats a cross-year range without reading the clock during prerendering", () => {
  using clock = vi.spyOn(Date, "now");
  const range = formatDateRange("2026-12-31", "2027-01-02", "ja");
  expect(clock).not.toHaveBeenCalled();
  expect(range).toBe("2026/12/31～2027/01/02");
});
