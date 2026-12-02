import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { AnswerChip, Button, ChoiceTile, LeafProgress, Segmented, Sheet, TextField, Toggle, buttonClass } from "./kit";

describe("Button", () => {
  it("uses the kit classes and stays a real button", () => {
    render(<Button variant="secondary" size="compact">Начать</Button>);
    const b = screen.getByRole("button", { name: "Начать" });
    expect(b).toHaveAttribute("type", "button");
    expect(b.className).toContain("btn-secondary");
    expect(b.className).toContain("btn-compact");
    expect(buttonClass("ghost", { size: "compact" })).not.toContain("btn-compact");
  });
});

describe("Segmented", () => {
  function Demo() {
    const [v, setV] = useState<"a" | "b" | "c">("a");
    return (
      <Segmented
        label="Тема"
        value={v}
        onChange={setV}
        options={[
          { value: "a", label: "Системная" },
          { value: "b", label: "Светлая" },
          { value: "c", label: "Тёмная" },
        ]}
      />
    );
  }
  it("is a radiogroup with arrow-key navigation", () => {
    render(<Demo />);
    expect(screen.getByRole("radio", { name: "Системная" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Системная" }), { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "Тёмная" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Тёмная" })).toHaveFocus();
  });
});

describe("choices and toggle", () => {
  it("expose pressed / switch state", () => {
    const on = vi.fn();
    render(
      <>
        <AnswerChip selected>Сон</AnswerChip>
        <ChoiceTile value={25} caption="мин" />
        <Toggle checked={false} onChange={on} label="Показать все функции сразу" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Сон" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "25 мин" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("switch", { name: "Показать все функции сразу" }));
    expect(on).toHaveBeenCalledWith(true);
  });
});

describe("LeafProgress", () => {
  it("summarises progress for screen readers", () => {
    render(<LeafProgress total={7} done={3} today={3} />);
    expect(screen.getByRole("img", { name: "3 из 7" })).toBeInTheDocument();
  });
});

describe("TextField", () => {
  it("links the label and the error", () => {
    render(<TextField label="Имя ростка" error="Слишком длинно" />);
    const input = screen.getByLabelText("Имя ростка");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Слишком длинно");
  });
});

describe("Sheet", () => {
  it("traps focus and closes on Escape", () => {
    const close = vi.fn();
    render(
      <Sheet open onClose={close} title="Мини-тесты распустятся через 3 дня" actions={<><Button>Сделать Минутку</Button><Button variant="ghost">Открыть всё сразу</Button></>}>
        Текст
      </Sheet>,
    );
    const dialog = screen.getByRole("dialog", { name: "Мини-тесты распустятся через 3 дня" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const first = screen.getByRole("button", { name: "Сделать Минутку" });
    const last = screen.getByRole("button", { name: "Открыть всё сразу" });
    expect(first).toHaveFocus();
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(close).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    render(<Sheet open={false} onClose={() => {}} title="Скрыто" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
