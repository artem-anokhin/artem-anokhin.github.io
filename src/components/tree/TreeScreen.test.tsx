import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { db, dayKey } from "@/lib/db";
import { emptyCheckIn } from "@/lib/checkin";
import { setShowAll } from "@/lib/unlocks";
import { TreeScreen } from "./TreeScreen";

afterEach(async () => {
  await Promise.all([db.checkins.clear(), db.focusTests.clear(), db.settings.clear()]);
});

describe("TreeScreen", () => {
  it("shows a seed, the first-step message and the growth map with no data", async () => {
    render(<TreeScreen />);
    expect(await screen.findByRole("img", { name: /Өскін: семя/ })).toBeInTheDocument();
    expect(screen.getByText(/первое семечко/)).toBeInTheDocument();
    expect(screen.getByText("Глава 1 · начало")).toBeInTheDocument();
    expect(screen.getByText(/0 листьев · ни один не потерян/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Минутка" })).toHaveAttribute("href", expect.stringMatching(/^\/checkin\/?$/));
    expect(screen.queryByRole("link", { name: "Тихий заход" })).toBeNull();
    expect(screen.getByRole("link", { name: /Помощь 111 · 150/ })).toBeInTheDocument();
  });

  it("counts today's check-in and test as leaves", async () => {
    const date = dayKey();
    await db.checkins.put({ ...emptyCheckIn(), date, createdAt: 1, updatedAt: 1 });
    await db.focusTests.add({ date, takenAt: 1, score: 70 });
    render(<TreeScreen />);
    expect(await screen.findByText(/2 листа · ни один не потерян/)).toBeInTheDocument();
    expect(screen.getByText("Глава 1 · день 1")).toBeInTheDocument();
    expect(screen.getByText("Минутки").previousSibling).toHaveTextContent("1");
  });

  it("opens a bud sheet with hints instead of a lock", async () => {
    render(<TreeScreen />);
    fireEvent.click(await screen.findByRole("button", { name: /Росток: через 3 дня/ }));
    const sheet = screen.getByRole("dialog", { name: "Росток" });
    expect(within(sheet).getByText("Тихий заход")).toBeInTheDocument();
    expect(within(sheet).getByText(/осталось 3 дня/)).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole("button", { name: "Закрыть" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("links every feature when «show all» is on", async () => {
    await setShowAll(true);
    render(<TreeScreen />);
    expect(await screen.findByRole("link", { name: "Итоги главы" })).toHaveAttribute("href", expect.stringMatching(/^\/week\/?$/));
  });
});
