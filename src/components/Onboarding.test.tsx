import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/settings";
import { getStart, getStartMap } from "@/lib/start";
import type { StoryParse } from "@/lib/story";
import { Onboarding } from "./Onboarding";

afterEach(async () => {
  vi.useRealTimers();
  await db.settings.clear();
});

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Onboarding", () => {
  it("fallback: one question → sourced plan → nothing stored until consent", async () => {
    const done = vi.fn();
    render(<Onboarding onDone={done} />);
    expect(screen.getByText("Привет! Давай вырастим твой росток")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Как назовём/), { target: { value: "Дуб" } });
    click("Дальше");
    click("Не хочу рассказывать — выбрать из списка");
    expect(screen.getByText("2 из 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Дальше" })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: /Откладываю дела/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Работаю" }));
    click("Дальше");
    expect(screen.getByText("Твой план на неделю: откладываю дела")).toBeInTheDocument();
    expect(screen.getByText("Начни с 15 минут")).toBeInTheDocument();
    expect(screen.getByText(/не ответ AI/)).toBeInTheDocument();
    expect(screen.getByText(/Wang, Wang & Gai, 2021/)).toBeInTheDocument();
    expect(screen.getByText("Не является медицинской консультацией")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /111/ })).toHaveAttribute("href", "tel:111");
    expect(await getProfile()).toBeNull();
    expect(screen.getByRole("button", { name: "Посадить росток" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    click("Посадить росток");
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect((await getProfile())!.mode).toBe("work");
    expect(await getStart()).toEqual({ goal: "work", blocker: "start", struggle: "procrastination", score: null, treeName: "Дуб" });
    expect(await getStartMap()).toBeNull();
  });

  it("story path: «Я понял так» (Ответ AI), wheel with proposals, survey, map, need, plan; saved only with consent", async () => {
    const parse = vi.fn(
      async (): Promise<StoryParse> => ({
        facts: [{ label: "Сон · факт", text: "~5–6 ч" }],
        goals: ["Начать ходить в зал"],
        spheres: { sleep: 4, rest: 3 },
        questions: [{ text: "Созвоны допоздна — часто?", options: ["Почти каждый день", "2–3 раза в неделю"] }],
        ai: true,
      }),
    );
    const done = vi.fn();
    render(<Onboarding onDone={done} parse={parse} />);
    click("Дальше");
    expect(screen.getByRole("heading", { name: "Расскажи о себе" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Твой рассказ"), { target: { value: "Сплю 5-6 часов, хочу в зал" } });
    click("Готово");
    expect(await screen.findByRole("heading", { name: "Я понял так" })).toBeInTheDocument();
    expect(parse).toHaveBeenCalledWith("Сплю 5-6 часов, хочу в зал");
    expect(screen.getByText("Ответ AI")).toBeInTheDocument();
    expect(screen.getByText("Начать ходить в зал")).toBeInTheDocument();
    click("2–3 раза в неделю");
    click("Верно, дальше");

    // Wheel: proposals are labelled, the person's value wins and a mismatch asks once.
    expect(screen.getAllByText("из рассказа")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Сон"), { target: { value: "8" } });
    expect(screen.getByRole("group", { name: "Уточнение" })).toBeInTheDocument();
    click("Привык — поставлю 4");
    expect(screen.queryByRole("group", { name: "Уточнение" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Активность"), { target: { value: "3" } });
    click("Дальше");

    // WHO-5: five answers, then PSS-4: four, then readiness.
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole("radio", { name: "Иногда" }));
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("radio", { name: "Иногда" }));
    click("7");
    click("Дальше");

    expect(screen.getByRole("heading", { name: "Твоя карта сейчас" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Радар 7 сфер: сон 4,.*активность 3,.*отдых 3/ })).toBeInTheDocument();
    expect(screen.getByText("Активность 3 · Отдых 3 · Сон 4")).toBeInTheDocument();
    expect(screen.getByRole("note", { name: "Где найти поддержку" })).toBeInTheDocument(); // WHO-5 = 20 ≤ threshold
    click("Что мне сейчас нужно?");
    expect(screen.getByRole("heading", { name: /нужно восстановление/ })).toBeInTheDocument();
    click("Да, собрать план");
    expect(screen.getByText("Главное сейчас: восстановление")).toBeInTheDocument();
    expect(screen.getByText("ещё: начать ходить в зал")).toBeInTheDocument();
    expect(await getProfile()).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    click("Посадить росток");
    await waitFor(() => expect(done).toHaveBeenCalled());
    const map = await getStartMap();
    expect(map).toMatchObject({ wheel: { sleep: 4, rest: 3, activity: 3 }, who5: 20, pss4: 8, readiness: 7, need: "recovery", goals: ["Начать ходить в зал"] });
    expect(map!.facts).toEqual(["Сон · факт: ~5–6 ч", "2–3 раза в неделю"]);
    expect((await getStart())!.struggle).toBe("sleep");
  });

  it("crisis words in the story stay on the device and show help", async () => {
    const parse = vi.fn();
    render(<Onboarding onDone={() => {}} parse={parse} />);
    click("Дальше");
    fireEvent.change(screen.getByLabelText("Твой рассказ"), { target: { value: "иногда не хочу жить" } });
    expect(screen.getByRole("note", { name: "Где найти поддержку" })).toHaveTextContent("111");
    click("Готово");
    expect(await screen.findByRole("heading", { name: "Я понял так" })).toBeInTheDocument();
    expect(parse).not.toHaveBeenCalled();
    expect(screen.queryByText("Ответ AI")).not.toBeInTheDocument();
  });

  it("a completed warm-up leads to the story", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Onboarding onDone={() => {}} />);
    click("Разминка «Цвет и слово» · 1 мин");
    click(/Я готов/);
    for (let i = 0; i < 8; i++) {
      act(() => vi.advanceTimersByTime(700));
      const word = screen.getByLabelText(/цвет букв — выберите/);
      const ink = getComputedStyle(word).color;
      const btns = screen.getAllByRole("button").filter((b) => b.closest('[aria-label="Цвет букв"]'));
      const right = btns.find((b) => getComputedStyle(b.querySelector("span")!).backgroundColor === ink) ?? btns[0]!;
      fireEvent.click(right);
    }
    expect(await screen.findByRole("heading", { name: "Расскажи о себе" })).toBeInTheDocument();
  });
});
