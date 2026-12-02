import { describe, expect, it } from "vitest";
import { emptyCheckIn } from "./checkin";
import { applyPulse } from "./pulse";

describe("applyPulse", () => {
  const base = { ...emptyCheckIn(), mind: { mood: 3 as const, stress: 5 as const } };
  it("moves mood and stress one step from yesterday, within 1–5", () => {
    const { data, answered } = applyPulse(base, { energy: -1, tension: 1 });
    expect(data.mind.mood).toBe(2);
    expect(data.mind.stress).toBe(5);
    expect(answered).toEqual(["mind"]);
  });
  it("sets the bedtime from a slot and answers sleep", () => {
    const { data, answered } = applyPulse(base, { bed: "night" });
    expect(data.sleep.bedtime).toBe("02:30");
    expect(answered).toEqual(["sleep"]);
  });
  it("answers nothing when the pulse is empty", () => {
    expect(applyPulse(base, {})).toEqual({ data: base, answered: [] });
  });
});
