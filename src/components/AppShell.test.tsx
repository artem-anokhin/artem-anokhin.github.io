import { render, screen, waitFor } from "@testing-library/react";
import { AppShell } from "./AppShell";

const nav = vi.hoisted(() => ({ replace: vi.fn(), path: "/insights/" }));
const { replace } = nav;
vi.mock("next/navigation", () => ({ usePathname: () => nav.path, useRouter: () => ({ replace }) }));

const consent = async (extra: { key: string; value: unknown }[] = []) => {
  const { db } = await import("@/lib/db");
  await db.settings.bulkPut([{ key: "profile", value: { mode: "study", consentAt: 1 } }, ...extra]);
  return db;
};

afterEach(async () => {
  nav.path = "/insights/";
  const { db } = await import("@/lib/db");
  await Promise.all([db.settings.clear(), db.checkins.clear()]);
});

describe("AppShell", () => {
  it("renders the 4 tabs and marks the current one", () => {
    render(<AppShell><p>content</p></AppShell>);
    for (const label of ["Сегодня", "Открытия", "Фокус", "Сад"]) {
      expect(screen.getAllByRole("link", { name: label }).length).toBeGreaterThan(0);
    }
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current.every((a) => a.textContent === "Открытия")).toBe(true);
    expect(screen.getAllByText("Не является медицинской консультацией").length).toBeGreaterThan(0);
  });

  it("shows content only after consent and labels demo data", async () => {
    nav.path = "/tree/";
    await consent([{ key: "demo", value: true }]);
    render(<AppShell><p>content</p></AppShell>);
    expect(screen.queryByText("content")).not.toBeInTheDocument();
    expect(await screen.findByText("content")).toBeInTheDocument();
    expect(await screen.findByText("Демо-данные.")).toBeInTheDocument();
  });

  it("shows a bud instead of a feature that has not opened yet", async () => {
    await consent();
    render(<AppShell><p>content</p></AppShell>);
    expect(await screen.findByRole("heading", { name: "Эта ветка ещё не распустилась" })).toBeInTheDocument();
    expect(screen.getByText(/откроется через 7 дней с Минуткой/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Показать всё" })).toHaveAttribute("href", expect.stringMatching(/^\/settings\/?$/));
    expect(screen.queryByText("content")).not.toBeInTheDocument();
  });

  it("opens a locked feature when «Показать всё» is on", async () => {
    await consent([{ key: "showAllFeatures", value: true }]);
    render(<AppShell><p>content</p></AppShell>);
    expect(await screen.findByText("content")).toBeInTheDocument();
  });

  it("redirects to onboarding when there is no consent yet", async () => {
    render(<AppShell><p>content</p></AppShell>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/welcome/"));
  });
});
