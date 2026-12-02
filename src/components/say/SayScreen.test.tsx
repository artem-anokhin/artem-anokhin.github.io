import "fake-indexeddb/auto";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SayScreen } from "./SayScreen";

const say = (text: string) => {
  fireEvent.change(screen.getByLabelText("Напиши или скажи"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Отправить" }));
};

describe("SayScreen", () => {
  it("answers with a template (no «Ответ AI») and drafts the day", async () => {
    render(<SayScreen />);
    say("опять лёг в три, выпил три кофе");
    expect(screen.getByText(/Записал/)).toBeInTheDocument();
    expect(screen.queryByText("Ответ AI")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Я понял так:" })).toBeInTheDocument();
    expect(screen.getByText("Кофе ×3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Поправить" })).toHaveAttribute("href", expect.stringMatching(/^\/checkin\/?$/));
  });
  it("shows the crisis card for crisis words, before any reply", () => {
    render(<SayScreen />);
    say("не хочу жить");
    expect(screen.getByRole("note", { name: "Где найти поддержку" })).toBeInTheDocument();
    expect(screen.getByText("111")).toBeInTheDocument();
    expect(screen.queryByText(/Записал/)).not.toBeInTheDocument();
  });
  it("labels an AI draft «Ответ AI»", async () => {
    render(<SayScreen buildDraft={async () => ({ facts: ["Сон ~5 ч"], ai: true })} />);
    say("спал 5");
    expect(await screen.findByText("Ответ AI")).toBeInTheDocument();
  });
});
