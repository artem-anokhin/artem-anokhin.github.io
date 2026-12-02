import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/settings";
import { getStart } from "@/lib/start";
import { Onboarding } from "./Onboarding";

afterEach(async () => {
  vi.useRealTimers();
  await db.settings.clear();
});

describe("Onboarding", () => {
  it("warm-up skipped → one question → sourced plan → nothing stored until consent", async () => {
    const done = vi.fn();
    render(<Onboarding onDone={done} />);
    expect(screen.getByText("Привет! Я Өскін")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Начнём" }));
    fireEvent.click(screen.getByRole("button", { name: "Пропустить" }));
    const show = screen.getByRole("button", { name: "Показать мой план" });
    expect(show).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Откладываю дела/ }));
    expect(screen.getByRole("button", { name: /Откладываю дела/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Работаю" }));
    fireEvent.click(show);
    expect(screen.getByText("Твоя неделя старта")).toBeInTheDocument();
    expect(screen.getByText("Начни с 15 минут")).toBeInTheDocument();
    expect(screen.getByText("Назови главную помеху")).toBeInTheDocument();
    expect(screen.getByText("общий совет")).toBeInTheDocument();
    expect(screen.getByText(/не ответ AI/)).toBeInTheDocument();
    expect(screen.getByText(/Wang, Wang & Gai, 2021/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
    expect(await getProfile()).toBeNull();
    expect(screen.getByText("Не является медицинской консультацией")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /111/ })).toHaveAttribute("href", "tel:111");
    expect(screen.getByRole("button", { name: "Посадить Өскін" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Как назовём/), { target: { value: "Дуб" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Посадить Өскін" }));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect((await getProfile())!.mode).toBe("work");
    expect(await getStart()).toEqual({ goal: "work", blocker: "start", struggle: "procrastination", score: null, treeName: "Дуб" });
  });

  it("a completed warm-up shows the start point", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Onboarding onDone={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Начнём" }));
    fireEvent.click(screen.getByRole("button", { name: /Я готов/ }));
    for (let i = 0; i < 8; i++) {
      act(() => vi.advanceTimersByTime(700));
      const word = screen.getByLabelText(/цвет букв — выберите/);
      const ink = getComputedStyle(word).color;
      const btns = screen.getAllByRole("button").filter((b) => b.closest('[aria-label="Цвет букв"]'));
      const right = btns.find((b) => getComputedStyle(b.querySelector("span")!).backgroundColor === ink) ?? btns[0]!;
      fireEvent.click(right);
    }
    fireEvent.click(screen.getByRole("button", { name: /Фокус/ }));
    fireEvent.click(screen.getByRole("button", { name: "Показать мой план" }));
    expect(screen.getByText("Твоя точка отсчёта")).toBeInTheDocument();
    expect(screen.getByText("Телефон — вне поля зрения")).toBeInTheDocument();
  });
});
