import { describe, expect, it } from "vitest";
import { EXHALE_MS, INHALE_MS, breathPhase } from "./breath";

describe("breathing", () => {
  it("alternates 4 s inhale and 6 s exhale", () => {
    expect(breathPhase(0)).toEqual({ inhale: true, breaths: 0 });
    expect(breathPhase(INHALE_MS)).toEqual({ inhale: false, breaths: 0 });
    expect(breathPhase(INHALE_MS + EXHALE_MS)).toEqual({ inhale: true, breaths: 1 });
    expect(breathPhase(-5).inhale).toBe(true);
  });
});
