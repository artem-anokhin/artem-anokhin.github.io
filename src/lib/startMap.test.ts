import { describe, expect, it } from "vitest";
import {
  PSS4_HIGH,
  WHO5_LOW,
  confirmWheel,
  findMismatch,
  limitQuestions,
  mergeWheel,
  needsHelp,
  pickNeed,
  pss4Score,
  sanitizeStartMap,
  setByUser,
  stressLabel,
  who5Score,
  type Wheel,
} from "./startMap";

describe("WHO-5", () => {
  it("sums five 0–5 answers and multiplies by 4 (0–100)", () => {
    expect(who5Score([5, 5, 5, 5, 5])).toBe(100);
    expect(who5Score([0, 0, 0, 0, 0])).toBe(0);
    expect(who5Score([3, 2, 3, 2, 1])).toBe(44);
  });
  it("is null when an item is skipped or out of range", () => {
    expect(who5Score([3, null, 3, 2, 1])).toBeNull();
    expect(who5Score([3, 2, 3, 2])).toBeNull();
    expect(who5Score([6, 2, 3, 2, 1])).toBeNull();
  });
  it("shows the help card at or below the threshold (rule, not AI)", () => {
    expect(needsHelp(WHO5_LOW)).toBe(true);
    expect(needsHelp(WHO5_LOW + 4)).toBe(false);
    expect(needsHelp(null)).toBe(false);
  });
});

describe("PSS-4", () => {
  it("reverses items 2 and 3 (0–16)", () => {
    expect(pss4Score([4, 0, 0, 4])).toBe(16);
    expect(pss4Score([0, 4, 4, 0])).toBe(0);
    expect(pss4Score([2, 2, 2, 2])).toBe(8);
  });
  it("is null with a skipped item; labels stress by the threshold", () => {
    expect(pss4Score([1, null, 2, 3])).toBeNull();
    expect(stressLabel(PSS4_HIGH)).toBe("выше среднего");
    expect(stressLabel(PSS4_HIGH - 1)).toBe("в пределах обычного");
    expect(stressLabel(null)).toBeNull();
  });
});

describe("rules of data", () => {
  it("story proposals never overwrite what the person set", () => {
    const mine: Wheel = { sleep: { value: 8, source: "user" } };
    const merged = mergeWheel(mine, { sleep: 4, rest: 3, activity: 12, bogus: 5 } as never);
    expect(merged.sleep).toEqual({ value: 8, source: "user" });
    expect(merged.rest).toEqual({ value: 3, source: "story" });
    expect(merged.activity).toEqual({ value: 10, source: "story" });
    expect(merged).not.toHaveProperty("bogus");
  });
  it("a later proposal replaces an earlier unconfirmed one, not a user value", () => {
    const a = mergeWheel({}, { rest: 3 });
    const b = mergeWheel(setByUser(a, "rest", 6), { rest: 2 });
    expect(b.rest).toEqual({ value: 6, source: "user" });
    expect(mergeWheel(a, { rest: 5 }).rest).toEqual({ value: 5, source: "story" });
  });
  it("«Дальше» confirms what is shown", () => {
    expect(confirmWheel({ sleep: { value: 4, source: "story" }, work: { value: 7, source: "user" } })).toEqual({ sleep: 4, work: 7 });
  });
  it("asks at most two clarifying questions", () => {
    expect(limitQuestions([1, 2, 3])).toEqual([1, 2]);
    expect(limitQuestions(undefined)).toEqual([]);
  });
  it("finds one mismatch of ≥ 3 points between rating and story", () => {
    const w = setByUser(mergeWheel({}, { sleep: 4, rest: 3 }), "sleep", 8);
    expect(findMismatch(w, { sleep: 4, rest: 3 })).toEqual({ key: "sleep", user: 8, story: 4 });
    expect(findMismatch(setByUser(w, "sleep", 6), { sleep: 4 })).toBeNull();
    expect(findMismatch(mergeWheel({}, { sleep: 4 }), { sleep: 4 })).toBeNull();
  });
});

describe("main need", () => {
  it("is picked by code from the lowest spheres", () => {
    expect(pickNeed({ sleep: 4, rest: 3, activity: 3, work: 7 }, null).need).toBe("recovery");
    expect(pickNeed({ sleep: 8, activity: 2, work: 7 }, null).need).toBe("movement");
    expect(pickNeed({ work: 2, sleep: 7 }, null).low[0]).toEqual({ key: "work", value: 2 });
  });
  it("high stress with a low mind sphere turns into calm", () => {
    expect(pickNeed({ mind: 3, work: 3, sleep: 7 }, 12).need).toBe("calm");
    expect(pickNeed({}, 12).need).toBe("calm");
  });
});

describe("sanitizeStartMap", () => {
  it("keeps valid fields and drops junk", () => {
    const m = sanitizeStartMap({ at: 1, need: "recovery", wheel: { sleep: 4, x: 3 }, who5: 44, pss4: 20, readiness: 7, facts: ["a", 3], goals: [] });
    expect(m).toEqual({ at: 1, need: "recovery", wheel: { sleep: 4 }, who5: 44, pss4: null, readiness: 7, facts: ["a"], goals: [] });
    expect(sanitizeStartMap({ at: 1, need: "nope" })).toBeNull();
  });
});
