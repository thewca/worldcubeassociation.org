import { describe, expect, it } from "vitest";
import { trimmedAttemptIndexes } from "@/lib/live/trimmedAttemptIndexes";
import formats from "@/lib/wca/data/formats";

const averageOf5 = formats.byId["a"];
const meanOf3 = formats.byId["m"];

describe("trimmedAttemptIndexes", () => {
  it("drops the best and worst attempt of an Average of 5", () => {
    expect(
      trimmedAttemptIndexes([300, 100, 400, 500, 200], averageOf5),
    ).toEqual(new Set([1, 3]));
  });

  it("drops a DNF as the worst attempt", () => {
    expect(trimmedAttemptIndexes([300, -1, 400, 100, 200], averageOf5)).toEqual(
      new Set([1, 3]),
    );
  });

  it("drops only one of two DNFs", () => {
    expect(trimmedAttemptIndexes([-1, 100, -1, 300, 200], averageOf5)).toEqual(
      new Set([1, 2]),
    );
  });

  it("drops nothing until all five attempts are entered", () => {
    expect(trimmedAttemptIndexes([300, 100, 400, 500, 0], averageOf5)).toEqual(
      new Set(),
    );
  });

  it("drops nothing from a Mean of 3", () => {
    expect(trimmedAttemptIndexes([300, 100, 200], meanOf3)).toEqual(new Set());
  });
});
