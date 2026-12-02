import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { emptyCheckIn } from "@/lib/checkin";
import { db, dayKey } from "@/lib/db";
import { TIPS } from "@/lib/tips";
import { HomeScreen, subline } from "./HomeScreen";
import { HistoryScreen } from "@/components/history/HistoryScreen";

const consent = () => db.settings.put({ key: "profile", value: { mode: "study", consentAt: 1 } });

afterEach(async () => {
  await Promise.all([db.checkins.clear(), db.focusTests.clear(), db.sessions.clear(), db.settings.clear()]);
});

const seedDays = async (n: number) => {
  for (let i = 1; i <= n; i++) {
    const date = `2026-10-${String(i).padStart(2, "0")}`;
    await db.checkins.put({ ...emptyCheckIn(), date, createdAt: 1, updatedAt: 1 });
    await db.focusTests.add({ date, takenAt: 1, score: 60 });
  }
};

const seedCheckinDays = async (n: number) => {
  for (let i = 1; i <= n; i++) {
    await db.checkins.put({ ...emptyCheckIn(), date: `2026-09-${String(i).padStart(2, "0")}`, createdAt: 1, updatedAt: 1 });
  }
};

describe("HomeScreen", () => {
  it("day 0: stage chip, week strip, one primary Минутка, a bud instead of a lock", async () => {
    await consent();
    render(<HomeScreen />);
    expect(await screen.findByRole("link", { name: /Минутка · 1 мин/ })).toHaveAttribute("href", expect.stringMatching(/^\/checkin\/?$/));
    expect(screen.getByRole("link", { name: /Семя · 0 дн\./ })).toHaveAttribute("href", expect.stringMatching(/^\/tree\/?$/));
    expect(screen.getByRole("list", { name: "Неделя: 0 из 7 дней с Минуткой" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Скажи, что на уме/ })).toHaveAttribute("href", expect.stringMatching(/^\/say\/?$/));
    expect(screen.getByRole("link", { name: /Тихий заход/ })).toHaveAttribute("href", expect.stringMatching(/^\/focus\/?$/));
    expect(screen.getByText("Распустится через 3 дня Минутки")).toBeInTheDocument();
    expect(screen.queryByText(/Открытие недели/)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("after Минутка shows the done state, test as next primary, and a sourced tip", async () => {
    await consent();
    await db.settings.put({ key: "showAllFeatures", value: true });
    const d = { ...emptyCheckIn(), date: dayKey(), createdAt: 1, updatedAt: 1 };
    d.food.breakfast = false;
    await db.checkins.put(d);
    render(<HomeScreen />);
    expect(await screen.findByText("Сегодня отмечено")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Минутка · 1 мин/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Тест реакции · 90 секунд/ })).toHaveAttribute("href", expect.stringMatching(/^\/test\/?$/));
    expect(screen.getByRole("link", { name: /Тихий заход/ })).toHaveAttribute("href", expect.stringMatching(/^\/focus\/?$/));
    expect(screen.getByText(/Источник:/).closest("a")).toHaveAttribute("href");
    expect(Object.values(TIPS).some((t) => screen.queryByText(t.title))).toBe(true);
    expect(screen.getByText("Не является медицинской консультацией")).toBeInTheDocument();
  });

  it("hides the test button once today's test is done", async () => {
    await consent();
    await db.settings.put({ key: "showAllFeatures", value: true });
    await db.checkins.put({ ...emptyCheckIn(), date: dayKey(), createdAt: 1, updatedAt: 1 });
    await db.focusTests.add({ date: dayKey(), takenAt: 1, score: 77 });
    render(<HomeScreen />);
    await screen.findByText("Сегодня отмечено");
    expect(screen.queryByRole("link", { name: /Тест реакции/ })).not.toBeInTheDocument();
  });

  it("Открытия: teaser counts paired days, then hides once 7 are there", async () => {
    await consent();
    await db.settings.put({ key: "seenBranch", value: 4 });
    await seedCheckinDays(2);
    await seedDays(6);
    const { unmount } = render(<HomeScreen />);
    expect(await screen.findByText("Открытия копятся")).toBeInTheDocument();
    expect(screen.getByText(/Ещё 1 день с Минуткой/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Саженец/ })).toBeInTheDocument();
    unmount();
    await seedDays(7);
    render(<HomeScreen />);
    await screen.findByRole("link", { name: /Саженец/ });
    expect(screen.queryByText(/Ещё 1 день с Минуткой/)).not.toBeInTheDocument();
  });

  it("«Мне сейчас тяжело» opens the help card with 111 and 150", async () => {
    await consent();
    render(<HomeScreen />);
    fireEvent.click(await screen.findByRole("button", { name: "Мне сейчас тяжело" }));
    expect(screen.getByRole("note", { name: "Где найти поддержку" })).toBeInTheDocument();
    expect(screen.getByText("111")).toBeInTheDocument();
    expect(screen.getByText("150")).toBeInTheDocument();
  });

  it("celebrates a new branch once, then remembers it", async () => {
    await consent();
    await seedCheckinDays(3);
    const { unmount } = render(<HomeScreen />);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Открылись Мини-тесты");
    expect(dialog).toHaveTextContent("Короткие игры на внимание и память");
    expect(screen.getByRole("link", { name: "Попробовать" })).toHaveAttribute("href", expect.stringMatching(/^\/tests\/?$/));
    fireEvent.click(screen.getByRole("button", { name: "Позже" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(async () => expect((await db.settings.get("seenBranch"))?.value).toBe(1));
    unmount();
    render(<HomeScreen />);
    await screen.findByRole("link", { name: /Росток/ });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("StartWeek on home", () => {
  it("shows day 1 of 7 with tasks tuned to the answers, and hides after the week", async () => {
    await db.settings.put({ key: "profile", value: { mode: "study", consentAt: Date.now() } });
    await db.settings.put({ key: "start", value: { goal: "exams", blocker: "start", score: 70 } });
    const { unmount } = render(<HomeScreen />);
    expect(await screen.findByText("Неделя старта")).toBeInTheDocument();
    expect(screen.getByText(/День 1 из 7/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Тихий заход · 15 минут/ })).toHaveAttribute("href", expect.stringMatching(/^\/focus\/?$/));
    unmount();
    await db.settings.put({ key: "profile", value: { mode: "study", consentAt: Date.now() - 9 * 86_400_000 } });
    render(<HomeScreen />);
    await screen.findByRole("link", { name: /Минутка · 1 мин/ });
    expect(screen.queryByText("Неделя старта")).not.toBeInTheDocument();
  });
});

describe("HistoryScreen", () => {
  it("shows the empty state, 7 day rows and all 30 on demand", async () => {
    render(<HistoryScreen />);
    expect(await screen.findByText(/Пока мало данных/)).toBeInTheDocument();
    expect(screen.getAllByText("без Минутки")).toHaveLength(7);
    fireEvent.click(screen.getByRole("button", { name: "Показать все 30 дней" }));
    expect(screen.getAllByText("без Минутки")).toHaveLength(30);
  });
});

describe("subline", () => {
  const base = { exam: null };
  it("welcomes back first, then a close exam", () => {
    expect(subline(base)).toBeNull();
    expect(subline({ ...base, away: 4 })).toMatch(/^С возвращением/);
    expect(subline({ ...base, exam: { title: "Матан", days: 0 } })).toBe("Сегодня «Матан». Удачи!");
    expect(subline({ ...base, exam: { title: "Матан", days: 1 } })).toBe("Завтра «Матан»");
    expect(subline({ ...base, exam: { title: "Матан", days: 5 } })).toBe("До «Матан» 5 дней");
  });
});
