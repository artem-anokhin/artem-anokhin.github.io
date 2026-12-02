import { describe, expect, it, vi } from "vitest";
import { aiEnabled, callAI, dayDraft, explainInsight, parseStory } from "./client";

const URL = "https://proxy.example";
const reply = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

describe("no-AI mode", () => {
  it("is on when the proxy address is empty: no request, templates instead", async () => {
    const f = reply({});
    expect(aiEnabled("")).toBe(false);
    expect(await callAI("day-draft", { texts: ["кофе"] }, { url: "", fetchImpl: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
    const p = await parseStory("сплю 5 часов", { url: "", fetchImpl: f });
    expect(p.ai).toBe(false);
    expect(p.facts[0]).toEqual({ label: "Сон · факт", text: "~5 ч" });
  });
  it("falls back when the proxy says no-ai or fails", async () => {
    expect(await dayDraft(["кофе"], { url: URL, fetchImpl: reply({ mode: "no-ai", reason: "chain-exhausted" }) })).toBeNull();
    const broken = vi.fn(async () => new Response("oops", { status: 502 })) as unknown as typeof fetch;
    expect((await parseStory("сплю 5 часов", { url: URL, fetchImpl: broken })).ai).toBe(false);
    const down = vi.fn(async () => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    expect(await explainInsight({ text: "x", metric: "sleep", days: 9 }, { url: URL, fetchImpl: down })).toBeNull();
  });
});

describe("crisis rules on the device", () => {
  it("never sends crisis wording to the proxy", async () => {
    const f = reply({ mode: "ai", model: "m", data: { facts: [] } });
    expect(await callAI("parse-story", { text: "иногда не хочу жить" }, { url: URL, fetchImpl: f })).toBeNull();
    expect(await dayDraft(["всё ок", "хочу исчезнуть"], { url: URL, fetchImpl: f })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
});

describe("AI answers", () => {
  it("parses a story and marks it as an AI answer", async () => {
    const f = reply({ mode: "ai", model: "gemini-x", data: { facts: [{ label: "Сон", text: "~5 ч" }], goals: [], spheres: { sleep: 4 }, questions: [] } });
    const p = await parseStory("сплю мало", { url: URL, fetchImpl: f });
    expect(p).toMatchObject({ ai: true, spheres: { sleep: 4 } });
    expect(f).toHaveBeenCalledWith(`${URL}/v1/parse-story`, expect.objectContaining({ method: "POST" }));
  });
  it("checks the knowledge-base id again on the device", async () => {
    expect(await explainInsight({ text: "x", metric: "sleep", days: 9 }, { url: URL, fetchImpl: reply({ mode: "ai", model: "m", data: { text: "Связь.", kb_id: "nope" } }) })).toBeNull();
    const ok = await explainInsight({ text: "x", metric: "sleep", days: 9 }, { url: URL, fetchImpl: reply({ mode: "ai", model: "m", data: { text: "Связь.", kb_id: "sleep-hours" } }) });
    expect(ok?.card.id).toBe("sleep-hours");
    expect(await dayDraft(["кофе"], { url: URL, fetchImpl: reply({ mode: "ai", model: "m", data: { facts: ["Кофе ×3"], kb_id: "fake" } }) })).toBeNull();
    expect(await dayDraft(["кофе"], { url: URL, fetchImpl: reply({ mode: "ai", model: "m", data: { facts: ["Кофе ×3"], kb_id: null } }) })).toEqual({ facts: ["Кофе ×3"], card: null });
  });
});
