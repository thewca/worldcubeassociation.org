import { describe, expect, it } from "vitest";
import { mergeAndOrderResults } from "@/lib/live/mergeAndOrderResults";
import { LiveResultsByRegistrationId } from "@/providers/LiveResultProvider";
import formats from "@/lib/wca/data/formats";
import { components } from "@/types/openapi";
import { getCollator } from "@/lib/i18n/collation";

const enCollator = getCollator("en");

type LiveCompetitor = components["schemas"]["LiveCompetitor"];

const makeCompetitor = (registrationId: number): LiveCompetitor => ({
  id: registrationId,
  registrant_id: registrationId,
  user_id: registrationId,
  name: `Competitor ${registrationId}`,
  country_iso2: "DE",
  wca_id: null,
});

const makeCompetitorsMap = (
  results: LiveResultsByRegistrationId,
): Map<number, LiveCompetitor> =>
  new Map(
    Object.keys(results).map((id) => {
      const regId = Number(id);
      return [regId, makeCompetitor(regId)];
    }),
  );

const testResults = {
  "1305694": [
    {
      global_pos: 3,
      local_pos: 3,
      registration_id: 1305694,
      best: -1,
      average: -1,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:39:37.663Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [
        {
          attempt_number: 1,
          value: -1,
        },
        {
          attempt_number: 2,
          value: -1,
        },
        {
          attempt_number: 3,
          value: -1,
        },
        {
          attempt_number: 4,
          value: -1,
        },
        {
          attempt_number: 5,
          value: -1,
        },
      ],
      result_id: 373,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1306128": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1306128,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.381Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 374,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1308094": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1308094,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.381Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 375,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1308110": [
    {
      global_pos: 2,
      local_pos: 2,
      registration_id: 1308110,
      best: 2344,
      average: 3481,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:41:02.883Z",
      advancing_questionable: true,
      event_id: "333bf",
      attempts: [
        {
          attempt_number: 1,
          value: 2344,
        },
        {
          attempt_number: 2,
          value: 2666,
        },
        {
          attempt_number: 3,
          value: 5555,
        },
        {
          attempt_number: 4,
          value: 3333,
        },
        {
          attempt_number: 5,
          value: 4444,
        },
      ],
      result_id: 376,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315364": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315364,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.381Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 377,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315365": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315365,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.381Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 378,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315366": [
    {
      global_pos: 1,
      local_pos: 1,
      registration_id: 1315366,
      best: 1233,
      average: 2237,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:40:00.628Z",
      advancing_questionable: true,
      event_id: "333bf",
      attempts: [
        {
          attempt_number: 1,
          value: 1234,
        },
        {
          attempt_number: 2,
          value: 5555,
        },
        {
          attempt_number: 3,
          value: 1233,
        },
        {
          attempt_number: 4,
          value: 4243,
        },
        {
          attempt_number: 5,
          value: 1234,
        },
      ],
      result_id: 379,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315367": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315367,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.381Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 380,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315368": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315368,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 381,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315369": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315369,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 382,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315370": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315370,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 383,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315371": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315371,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 384,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315378": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315378,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 385,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315393": [
    {
      global_pos: 3,
      local_pos: 3,
      registration_id: 1315393,
      best: -1,
      average: -1,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:41:32.045Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [
        {
          attempt_number: 1,
          value: -1,
        },
        {
          attempt_number: 2,
          value: -2,
        },
        {
          attempt_number: 3,
          value: -2,
        },
        {
          attempt_number: 4,
          value: -2,
        },
        {
          attempt_number: 5,
          value: -1,
        },
      ],
      result_id: 386,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315421": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315421,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 387,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315477": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315477,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 388,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315578": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315578,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 389,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1315709": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1315709,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 390,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1316300": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1316300,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 391,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
  "1318453": [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: 1318453,
      best: 0,
      average: 0,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-04-13T14:38:45.382Z",
      advancing_questionable: false,
      event_id: "333bf",
      attempts: [],
      result_id: 392,
      forecast_statistics: null,
      round_wcif_id: "333bf-r1",
    },
  ],
};
// 333bf-r1 uses Ao5 format (sort by average, then single)
const ao5Format = formats.byId["a"];
// FMC uses Mean of 3 (sort by average/mean, then single)
const mo3Format = formats.byId["m"];

const makeFmcResult = (
  registrationId: number,
  best: number,
  average: number,
): LiveResultsByRegistrationId => ({
  [String(registrationId)]: [
    {
      global_pos: 0,
      local_pos: 0,
      registration_id: registrationId,
      best,
      average,
      single_record_tag: "",
      average_record_tag: "",
      advancing: false,
      last_attempt_entered_at: "2026-05-01T10:00:00.000Z",
      advancing_questionable: false,
      event_id: "333fm",
      attempts: [],
      round_wcif_id: "333fm-r1",
    },
  ],
});

describe("mergeAndOrderResults", () => {
  it("ranks valid competitors above DNF and empty competitors", () => {
    const subset: LiveResultsByRegistrationId = {
      "1315366": testResults["1315366"], // valid, average=2237 (rank 1)
      "1308110": testResults["1308110"], // valid, average=3481 (rank 2)
      "1305694": testResults["1305694"], // all DNF
      "1306128": testResults["1306128"], // empty
    };

    const result = mergeAndOrderResults(
      subset,
      makeCompetitorsMap(subset),
      ao5Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1315366]).toBe(1);
    expect(posById[1308110]).toBe(2);
    expect(posById[1305694]).toBe(3);
    expect(posById[1306128]).toBe(4);
  });

  it("ties DNF and DNS competitors at the same global_pos", () => {
    // 1305694: all DNF (best=-1, average=-1)
    // 1315393: mix of DNF and DNS (best=-1, average=-1) — should tie with 1305694
    const subset: LiveResultsByRegistrationId = {
      "1315366": testResults["1315366"],
      "1308110": testResults["1308110"],
      "1305694": testResults["1305694"],
      "1315393": testResults["1315393"],
    };

    const result = mergeAndOrderResults(
      subset,
      makeCompetitorsMap(subset),
      ao5Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1315366]).toBe(1);
    expect(posById[1308110]).toBe(2);
    expect(posById[1305694]).toBe(3);
    expect(posById[1315393]).toBe(3);
  });

  it("ranks DNF competitors above empty competitors", () => {
    const subset: LiveResultsByRegistrationId = {
      "1315366": testResults["1315366"],
      "1308110": testResults["1308110"],
      "1305694": testResults["1305694"],
      "1315393": testResults["1315393"],
      "1306128": testResults["1306128"],
      "1308094": testResults["1308094"],
    };

    const result = mergeAndOrderResults(
      subset,
      makeCompetitorsMap(subset),
      ao5Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1305694]).toBe(3);
    expect(posById[1315393]).toBe(3);
    // Empty competitors come after both DNF/DNS, tied with each other at rank 5
    expect(posById[1306128]).toBe(5);
    expect(posById[1308094]).toBe(5);
  });

  it("gives all empty competitors the same global_pos using the full dataset", () => {
    const result = mergeAndOrderResults(
      testResults,
      makeCompetitorsMap(testResults),
      ao5Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    // 2 valid + 2 DNF/DNS = 4 non-empty; empty competitors start at rank 5
    const emptyIds = [
      1306128, 1308094, 1315364, 1315365, 1315367, 1315368, 1315369, 1315370,
      1315371, 1315378, 1315421, 1315477, 1315578, 1315709, 1316300, 1318453,
    ];
    for (const id of emptyIds) {
      expect(posById[id], `expected ${id} to have global_pos 5`).toBe(5);
    }
  });
});

describe("mergeAndOrderResults for FMC (Mean of 3)", () => {
  it("ranks incomplete result (best=39) above DNF mean result (best=40)", () => {
    // Both have invalid means; they should rank only by best single.
    // incomplete: average=0, best=39 (only one attempt entered)
    // DNF mean:   average=-1, best=40 (two valid + one DNF)
    const fmcResults: LiveResultsByRegistrationId = {
      ...makeFmcResult(1, 20, 2500), // complete mean of 25 moves → rank 1
      ...makeFmcResult(2, 25, 3000), // complete mean of 30 moves → rank 2
      ...makeFmcResult(3, 30, 3500), // complete mean of 35 moves → rank 3
      ...makeFmcResult(4, 39, 0), // incomplete (one attempt only) → rank 4
      ...makeFmcResult(5, 40, -1), // DNF mean (40, 50, DNF)      → rank 5
    };

    const result = mergeAndOrderResults(
      fmcResults,
      makeCompetitorsMap(fmcResults),
      mo3Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1]).toBe(1);
    expect(posById[2]).toBe(2);
    expect(posById[3]).toBe(3);
    expect(posById[4]).toBe(4); // incomplete with best=39 ranks above DNF mean with best=40
    expect(posById[5]).toBe(5);
  });

  it("ranks all-DNF result (best=-1) at the very bottom, below incomplete and DNF mean", () => {
    // Tier 1: valid means
    // Tier 2: invalid mean but valid single (incomplete or partial DNF) — ranked by best single
    // Tier 3: invalid mean AND invalid single (all DNF/DNS) — ranked last
    const fmcResults: LiveResultsByRegistrationId = {
      ...makeFmcResult(1, 20, 2500), // complete mean of 25 moves → rank 1
      ...makeFmcResult(2, 25, 3000), // complete mean of 30 moves → rank 2
      ...makeFmcResult(3, 30, 3500), // complete mean of 35 moves → rank 3
      ...makeFmcResult(4, 39, 0), // incomplete (one attempt only, best=39)  → rank 4
      ...makeFmcResult(5, 40, -1), // DNF mean, best single=40               → rank 5
      ...makeFmcResult(6, -1, -1), // all DNF (best=-1, mean=-1)              → rank 6
    };

    const result = mergeAndOrderResults(
      fmcResults,
      makeCompetitorsMap(fmcResults),
      mo3Format,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1]).toBe(1);
    expect(posById[2]).toBe(2);
    expect(posById[3]).toBe(3);
    expect(posById[4]).toBe(4);
    expect(posById[5]).toBe(5);
    expect(posById[6]).toBe(6); // all-DNF ranks below everyone with a valid single
  });
});

describe("mergeAndOrderResults tie order", () => {
  it("lists tied and empty competitors by name, not registration id", () => {
    const subset: LiveResultsByRegistrationId = {
      "1305694": testResults["1305694"], // all DNF
      "1315393": testResults["1315393"], // DNF/DNS, tied with 1305694
      "1306128": testResults["1306128"], // empty
      "1308094": testResults["1308094"], // empty
    };
    const competitors = new Map<number, LiveCompetitor>([
      [1305694, { ...makeCompetitor(1305694), name: "Zoe Zielinska" }],
      [1315393, { ...makeCompetitor(1315393), name: "Adam Adamski" }],
      [1306128, { ...makeCompetitor(1306128), name: "Yan Yablonski" }],
      [1308094, { ...makeCompetitor(1308094), name: "Bea Barska" }],
    ]);

    const result = mergeAndOrderResults(
      subset,
      competitors,
      ao5Format,
      enCollator,
    );

    expect(result.map((r) => r.name)).toEqual([
      "Adam Adamski",
      "Zoe Zielinska",
      "Bea Barska",
      "Yan Yablonski",
    ]);
  });

  it("does not crash when a tied result has no competitor", () => {
    const subset: LiveResultsByRegistrationId = {
      "1306128": testResults["1306128"], // empty
      "1308094": testResults["1308094"], // empty
    };
    const competitors = new Map<number, LiveCompetitor>([
      [1306128, { ...makeCompetitor(1306128), name: "Yan Yablonski" }],
    ]);

    const result = mergeAndOrderResults(
      subset,
      competitors,
      ao5Format,
      enCollator,
    );

    expect(result.map((r) => r.name)).toEqual([undefined, "Yan Yablonski"]);
  });
});

describe.each(["3", "5"])("mergeAndOrderResults for Best of %s", (formatId) => {
  const bestOfFormat = formats.byId[formatId];

  const makeBestOfResult = (
    registrationId: number,
    attemptValues: number[],
    best: number,
    average: number,
  ): LiveResultsByRegistrationId => ({
    [String(registrationId)]: [
      {
        global_pos: 0,
        local_pos: 0,
        registration_id: registrationId,
        best,
        average,
        single_record_tag: "",
        average_record_tag: "",
        advancing: false,
        last_attempt_entered_at: "2026-05-01T10:00:00.000Z",
        advancing_questionable: false,
        event_id: "333bf",
        attempts: attemptValues.map((value, index) => ({
          attempt_number: index + 1,
          value,
        })),
        round_wcif_id: "333bf-r1",
      },
    ],
  });

  it("ranks every DNF competitor above every empty competitor", () => {
    // Registration ids are interleaved so a registration-id fallback would
    // mix empty rows in between DNF rows.
    const bestOfResults: LiveResultsByRegistrationId = {
      ...makeBestOfResult(1, [-1, 6000], 6000, 0), // valid single → rank 1
      ...makeBestOfResult(2, [-1, -2, -2], -1, -1), // all DNF/DNS, average DNF
      ...makeBestOfResult(3, [], 0, 0), // empty
      ...makeBestOfResult(4, [-1], -1, 0), // single DNF, average incomplete
      ...makeBestOfResult(5, [], 0, 0), // empty
      ...makeBestOfResult(6, [-1], -1, 0), // single DNF, average incomplete
    };

    const result = mergeAndOrderResults(
      bestOfResults,
      makeCompetitorsMap(bestOfResults),
      bestOfFormat,
      enCollator,
    );

    expect(result.map((r) => r.id)).toEqual([1, 2, 4, 6, 3, 5]);
    expect(result.map((r) => r.global_pos)).toEqual([1, 2, 2, 2, 5, 5]);
  });

  it("ties competitors with the same single regardless of their mean", () => {
    const bestOfResults: LiveResultsByRegistrationId = {
      ...makeBestOfResult(1, [6000, 8000, 7000], 6000, 7000), // mean 1:10.00
      ...makeBestOfResult(2, [6000, -1, 9000], 6000, -1), // mean DNF
      ...makeBestOfResult(3, [6500, 6500, 6500], 6500, 6500), // worse single
    };

    const result = mergeAndOrderResults(
      bestOfResults,
      makeCompetitorsMap(bestOfResults),
      bestOfFormat,
      enCollator,
    );
    const posById = Object.fromEntries(result.map((r) => [r.id, r.global_pos]));

    expect(posById[1]).toBe(1);
    expect(posById[2]).toBe(1);
    expect(posById[3]).toBe(3);
  });
});
