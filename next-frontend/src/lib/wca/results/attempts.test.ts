import { describe, expect, it } from "vitest";
import { average } from "@/lib/wca/results/attempts";

describe("average", () => {
  it("returns the mean of 3", () => {
    expect(average([400, 500, 900], "333")).toEqual(600);
  });

  it("returns the mean of the middle 3 for an average of 5", () => {
    expect(average([900, -1, 700, 800, 900], "333")).toEqual(867);
  });

  it("returns DNF if an unsuccessful attempt is counting", () => {
    expect(average([900, -1, 700, 800, -1], "333")).toEqual(-1);
  });

  it("returns the scaled mean for 3x3x3 Fewest Moves", () => {
    expect(average([24, 25, 27], "333fm")).toEqual(2533);
  });

  it("rounds the mean once at the precision based on the 10-minute rule", () => {
    expect(average([59949, 60100, 60100], "777")).toEqual(60000);
    expect(average([59950, 60100, 60100], "777")).toEqual(60100);
    expect(average([59949, 60000, 60000], "777")).toEqual(59983);
    expect(average([59000, 59949, 60100, 60100, -1], "333")).toEqual(60000);
  });
});
