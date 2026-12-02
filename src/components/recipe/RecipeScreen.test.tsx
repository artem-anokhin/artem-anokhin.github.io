import "fake-indexeddb/auto";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecipeScreen } from "./RecipeScreen";

describe("RecipeScreen", () => {
  it("always shows first aid and the crisis help", async () => {
    render(<RecipeScreen />);
    expect(screen.getByRole("heading", { name: "Рецепт плохого дня" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Подыши минуту/ })).toHaveAttribute("href", expect.stringMatching(/^\/breathe\/?$/));
    expect(screen.getByText(/психолог твоего вуза/)).toBeInTheDocument();
    expect(await screen.findByText(/из 7/)).toBeInTheDocument();
    expect(screen.getByText(/111/)).toBeInTheDocument();
  });
});
