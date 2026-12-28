import { describe, expect, it } from "vitest";
import { getCollator } from "@/lib/i18n/collation";

describe("getCollator", () => {
  it("sorts accented letters alongside their base letters", () => {
    const names = ["Zoe", "Émile", "Åsa", "Jose"];

    expect(names.toSorted((a, b) => getCollator("en").compare(a, b))).toEqual([
      "Åsa",
      "Émile",
      "Jose",
      "Zoe",
    ]);
  });

  it("follows the locale's alphabet", () => {
    expect(getCollator("en").compare("Åsa", "Zoe")).toBeLessThan(0);
    expect(getCollator("sv").compare("Åsa", "Zoe")).toBeGreaterThan(0);
  });

  it("sorts case-insensitively", () => {
    expect(getCollator("en").compare("alice", "Alice")).toBe(0);
  });
});
