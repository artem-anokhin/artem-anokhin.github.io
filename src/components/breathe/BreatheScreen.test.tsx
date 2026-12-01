import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BreatheScreen } from "./BreatheScreen";

describe("BreatheScreen (shanyrak)", () => {
  it("starts with a chosen length; the shanyrak grows on the inhale", () => {
    render(<BreatheScreen />);
    expect(screen.getByTestId("shanyrak")).toHaveAttribute("data-phase", "exhale");
    fireEvent.click(screen.getByLabelText("3 мин"));
    fireEvent.click(screen.getByRole("button", { name: "Начать" }));
    expect(screen.getByText("Вдох")).toBeInTheDocument();
    expect(screen.getByText(/Осталось 180 с/)).toBeInTheDocument();
    const s = screen.getByTestId("shanyrak");
    expect(s).toHaveAttribute("data-phase", "inhale");
    expect(s.style.getPropertyValue("--s")).toBe("1.15");
    expect(s.style.transition).toContain("4000ms");
  });

  it("keeps the disclaimer and source link", () => {
    render(<BreatheScreen />);
    expect(screen.getByText(/Не является медицинской консультацией/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Обзор исследований/ })).toHaveAttribute("target", "_blank");
  });
});
