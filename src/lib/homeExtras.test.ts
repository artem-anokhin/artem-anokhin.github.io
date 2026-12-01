import { describe, expect, it } from "vitest";
import { emptyCheckIn } from "./checkin";
import { awayDays, daysBetween, greeting, heroMood, leafPath, memory, todayTags, weekLeaves, weekTags } from "./homeExtras";
import { unlockState } from "./unlocks";

const ci = (date: string, patch = {}) => ({ ...emptyCheckIn(), date, createdAt: 1, updatedAt: 1, ...patch });

describe("home extras", () => {
  it("counts calendar days and away gaps", () => {
    expect(daysBetween("2026-11-01", "2026-11-22")).toBe(21);
    expect(awayDays(["2026-11-18"], "2026-11-22")).toBe(4);
    expect(awayDays(["2026-11-20"], "2026-11-22")).toBeNull();
    expect(awayDays(["2026-11-10", "2026-11-22"], "2026-11-22")).toBeNull();
    expect(awayDays([], "2026-11-22")).toBeNull();
  });

  it("top week tags across spheres, last 7 days only", () => {
    const rows = [
      ci("2026-11-22", { activity: { level: "medium", note: "", kinds: ["swim"] } }),
      ci("2026-11-20", { activity: { level: "medium", note: "", kinds: ["swim"] }, rest: { type: "hobby", kinds: ["manga"] } }),
      ci("2026-11-10", { rest: { type: "hobby", kinds: ["movie"] } }),
    ];
    expect(weekTags(rows, "2026-11-22").map((t) => [t.label, t.count])).toEqual([
      ["Плавание", 2],
      ["Манга, комиксы", 1],
    ]);
  });

  it("memory prefers the oldest anniversary and skips empty notes", () => {
    const key = (t: number) => new Date(t).toISOString().slice(0, 10);
    const at = (d: string) => new Date(`${d}T10:00:00Z`).getTime();
    expect(memory([{ text: "Сдал лабу!", createdAt: at("2026-11-15") }], [], "2026-11-22", key)).toEqual({ label: "Неделю назад", text: "Сдал лабу!" });
    expect(memory([], [ci("2026-10-23", { note: "Первый день" })], "2026-11-22", key)).toEqual({ label: "Месяц назад", text: "Первый день" });
    expect(memory([{ text: "  ", createdAt: at("2026-11-15") }], [], "2026-11-22", key)).toBeNull();
  });
});

describe("weekEcho", () => {
  it("names a today tag that repeats ≥3 times this week", async () => {
    const { weekEcho } = await import("./homeExtras");
    const swim = (date: string) => ci(date, { activity: { level: "medium", note: "", kinds: ["swim"] } });
    const rows = [swim("2026-11-18"), swim("2026-11-20"), swim("2026-11-22")];
    expect(weekEcho(rows[2]!, rows)).toBe("🏊 Плавание — 3-й раз за неделю");
    expect(weekEcho(ci("2026-11-22"), rows)).toBeNull();
  });
});

describe("weekEcho window", () => {
  it("a tag 7 days ago does not count", async () => {
    const { weekEcho } = await import("./homeExtras");
    const swim = (date: string) => ci(date, { activity: { level: "medium", note: "", kinds: ["swim"] } });
    const rows = [swim("2026-11-15"), swim("2026-11-20"), swim("2026-11-22")];
    expect(weekEcho(rows[2]!, rows)).toBeNull();
  });
});

describe("today hero helpers", () => {
  it("greets by hour", () => {
    expect(greeting(7)).toBe("Доброе утро");
    expect(greeting(13)).toBe("Добрый день");
    expect(greeting(20)).toBe("Добрый вечер");
    expect(greeting(2)).toBe("Доброй ночи");
  });

  it("Өскін is happy after Минутка, sleepy after silence, never sad", () => {
    expect(heroMood(true, 5)).toBe("happy");
    expect(heroMood(false, 4)).toBe("sleepy");
    expect(heroMood(false, null)).toBe("calm");
  });

  it("leaf path counts days to the first Открытие, then to the next branch", () => {
    expect(leafPath(unlockState(0))).toMatchObject({ filled: 0, total: 7, lead: "0 из 7 дней", rest: "до первого открытия" });
    expect(leafPath(unlockState(5))).toMatchObject({ filled: 5, lead: "5 из 7 дней" });
    expect(leafPath(unlockState(10))).toMatchObject({ filled: 3, lead: "Ещё 4 дня", rest: "до ветки «Дерево»" });
    expect(leafPath(unlockState(29)).lead).toBe("Ещё 1 день");
    expect(leafPath(unlockState(40))).toMatchObject({ filled: 7, lead: "Сад цветёт" });
  });

  it("week leaves: 7 days ending today with mood only when answered", () => {
    const rows = [ci("2026-11-22", { mind: { stress: 2, mood: 5 } }), ci("2026-11-20", { answered: ["sleep"] })];
    const w = weekLeaves(rows, "2026-11-22");
    expect(w.map((d) => d.date)).toEqual(["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]);
    expect(w[6]).toMatchObject({ checkin: true, mood: 5, today: true });
    expect(w[4]).toMatchObject({ checkin: true, mood: null });
    expect(w[5]).toMatchObject({ checkin: false, mood: null });
  });

  it("today's tags as an echo", () => {
    expect(todayTags(ci("2026-11-22", { activity: { level: "medium", note: "", kinds: ["swim"] } }))).toEqual([expect.stringContaining("Плавание")]);
    expect(todayTags(ci("2026-11-22"))).toEqual([]);
  });
});
