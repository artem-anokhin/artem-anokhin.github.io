import { afterEach, describe, expect, it } from "vitest";
import { applyTheme, readTheme, THEME_KEY } from "./theme";

describe("theme", () => {
  afterEach(() => applyTheme("system"));
  it("defaults to system", () => {
    expect(readTheme()).toBe("system");
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
  it("pins dark and returns to system", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(readTheme()).toBe("dark");
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });
});
