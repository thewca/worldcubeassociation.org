// @vitest-environment node

import i18next from "i18next";
import { describe, expect, it } from "vitest";
import { translateMessage } from "./translateMessage";

const i18n = i18next.createInstance();
await i18n.init({
  lng: "en",
  keySeparator: false,
  interpolation: { prefix: "%{", suffix: "}", escapeValue: false },
  resources: {
    en: {
      translation: {
        "messages.plain": "Nothing to fill in.",
        "messages.cutoff": "Round %{round_number} in %{event} is too fast.",
        "messages.championship": "There is already a %{championship_type}.",
        "championship_types.national": "National Championship: %{country}",
        "events.333": "3x3x3 Cube",
        "countries.ES": "Spain",
      },
    },
  },
});

describe("translateMessage", () => {
  it("translates a message without params", () => {
    expect(translateMessage(i18n.t, { key: "messages.plain" })).toBe(
      "Nothing to fill in.",
    );
  });

  it("translates params that are messages themselves", () => {
    const message = {
      key: "messages.cutoff",
      params: { round_number: 1, event: { key: "events.333" } },
    };

    expect(translateMessage(i18n.t, message)).toBe(
      "Round 1 in 3x3x3 Cube is too fast.",
    );
  });

  it("translates messages nested more than one level deep", () => {
    const message = {
      key: "messages.championship",
      params: {
        championship_type: {
          key: "championship_types.national",
          params: { country: { key: "countries.ES" } },
        },
      },
    };

    expect(translateMessage(i18n.t, message)).toBe(
      "There is already a National Championship: Spain.",
    );
  });
});
