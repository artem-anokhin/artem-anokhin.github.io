import { describe, expect, it } from "vitest";
import { sproutPhase } from "./GrowingSprout";

describe("GrowingSprout", () => {
  it("names each growth phase from seed to flower", () => {
    expect([0, 0.2, 0.4, 0.6, 0.8, 0.95, 1].map(sproutPhase)).toEqual([
      "Семя просыпается",
      "Пробивается росток",
      "Раскрываются листья",
      "Росток крепнет",
      "Набирается бутон",
      "Скоро распустится",
      "Распустился",
    ]);
  });

});
