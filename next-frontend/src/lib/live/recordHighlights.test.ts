import { describe, expect, it } from "vitest";
import { orderedRecordHighlights } from "@/lib/live/recordHighlights";

const result = (
  singleRecordTag: string | null,
  averageRecordTag: string | null,
) => ({
  best: 100,
  average: 200,
  single_record_tag: singleRecordTag,
  average_record_tag: averageRecordTag,
});

describe("orderedRecordHighlights", () => {
  it("puts the higher record first, even when it is the average", () => {
    expect(
      orderedRecordHighlights(result("PR", "ER")).map((r) => r.tag),
    ).toEqual(["ER", "PR"]);
  });

  it("puts the single first when both hold the same kind of record", () => {
    expect(
      orderedRecordHighlights(result("NR", "NR")).map((r) => r.statistic),
    ).toEqual(["single", "average"]);
  });

  it("ranks a world record above a continental one", () => {
    expect(
      orderedRecordHighlights(result("NAR", "WR")).map((r) => r.badge.label),
    ).toEqual(["WR", "CR"]);
  });

  it("returns nothing when neither result is a record", () => {
    expect(orderedRecordHighlights(result(null, null))).toEqual([]);
  });
});
