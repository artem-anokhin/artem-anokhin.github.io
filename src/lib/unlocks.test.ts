import { describe, expect, it } from "vitest";
import { featureForRoute, unlockState } from "./unlocks";

describe("unlockState", () => {
  it("opens only the seed branch on day 0", () => {
    const s = unlockState(0);
    expect(s.branch).toBe(0);
    expect(s.open.has("minutka")).toBe(true);
    expect(s.open.has("focus")).toBe(true);
    expect(s.open.has("tests")).toBe(false);
    expect(s.next?.daysLeft).toBe(3);
  });
  it("counts days with data, not calendar days", () => {
    expect(unlockState(6).branch).toBe(1);
    expect(unlockState(7).open.has("insights")).toBe(true);
    expect(unlockState(30).next).toBeNull();
  });
  it("show-all opens everything", () => {
    expect(unlockState(0, true).open.has("chapter")).toBe(true);
  });
});

describe("featureForRoute", () => {
  it("maps routes and leaves safety routes open", () => {
    expect(featureForRoute("/focus")).toBe("focus");
    expect(featureForRoute("/tests/stroop/")).toBe("tests");
    expect(featureForRoute("/library/")).toBeNull();
    expect(featureForRoute("/settings/")).toBeNull();
    expect(featureForRoute("/")).toBeNull();
  });
});
