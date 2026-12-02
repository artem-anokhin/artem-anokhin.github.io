import { beforeEach, describe, expect, it, vi } from "vitest";
import { CARDS } from "@/lib/library";
import KB from "../../../ai-proxy/kb.json";
import { classify429, createHandler, nextDailyReset, resetExhausted, runChain, type Env } from "../../../ai-proxy/worker";

const ENV: Env = { GEMINI_API_KEY: "test-key", AI_MODELS: "model-a, model-b" };
const ok = (data: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] }), { status: 200 });
const limit = (perDay: boolean, delay = "2s") =>
  new Response(
    JSON.stringify({
      error: {
        code: 429,
        details: [
          { "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: perDay ? "GenerateRequestsPerDayPerProjectPerModel-FreeTier" : "GenerateRequestsPerMinutePerProjectPerModel-FreeTier" }] },
          { "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: delay },
        ],
      },
    }),
    { status: 429 },
  );
const modelOf = (call: unknown[]) => String(call[0]).match(/models\/([^:]+):/)![1];

function deps(responses: Response[]) {
  const fetch = vi.fn<(url: unknown, init?: unknown) => Promise<Response>>(async () => responses.shift() ?? new Response("{}", { status: 500 }));
  return { fetch: fetch as unknown as typeof globalThis.fetch, spy: fetch, now: () => Date.UTC(2026, 11, 3, 10), sleep: vi.fn(async () => {}), log: vi.fn() };
}
const DRAFT = { facts: ["Сон ~5 ч"], kb_id: "sleep-hours" };

beforeEach(() => resetExhausted());

describe("model chain", () => {
  it("daily 429 marks the model until reset and moves to the next one", async () => {
    const d = deps([limit(true), ok(DRAFT), ok(DRAFT)]);
    expect(await runChain("day-draft", { texts: ["спал 5"] }, ENV, d)).toEqual({ mode: "ai", model: "model-b", data: DRAFT });
    expect(d.sleep).not.toHaveBeenCalled();
    await runChain("day-draft", { texts: ["спал 5"] }, ENV, d);
    expect(d.spy.mock.calls.map(modelOf)).toEqual(["model-a", "model-b", "model-b"]);
  });

  it("minute 429 waits once and retries the same model", async () => {
    const d = deps([limit(false, "2s"), ok(DRAFT)]);
    expect(await runChain("day-draft", { texts: ["кофе"] }, ENV, d)).toMatchObject({ mode: "ai", model: "model-a" });
    expect(d.sleep).toHaveBeenCalledWith(2000);
    expect(d.spy.mock.calls.map(modelOf)).toEqual(["model-a", "model-a"]);
  });

  it("a second minute 429 goes to the next model; the pause is capped", async () => {
    const d = deps([limit(false, "90s"), limit(false), ok(DRAFT)]);
    expect(await runChain("day-draft", { texts: ["кофе"] }, ENV, d)).toMatchObject({ mode: "ai", model: "model-b" });
    expect(d.sleep).toHaveBeenCalledWith(10_000);
  });

  it("ends in no-AI mode when every model fails, and without a key never calls out", async () => {
    const d = deps([new Response("x", { status: 500 }), limit(true)]);
    expect(await runChain("day-draft", { texts: ["кофе"] }, ENV, d)).toEqual({ mode: "no-ai", reason: "chain-exhausted" });
    const n = deps([]);
    expect(await runChain("day-draft", { texts: ["кофе"] }, {}, n)).toEqual({ mode: "no-ai", reason: "no-key" });
    expect(n.spy).not.toHaveBeenCalled();
  });

  it("logs the model for every call", async () => {
    const d = deps([ok(DRAFT)]);
    await runChain("day-draft", { texts: ["кофе"] }, ENV, d);
    expect(JSON.parse(d.log.mock.calls[0]![0])).toMatchObject({ t: "ai", task: "day-draft", model: "model-a", status: 200, valid: true });
  });
});

describe("knowledge-base id check", () => {
  it("discards an answer with an unknown id and takes the next model's", async () => {
    const d = deps([ok({ text: "Связь, не причина.", kb_id: "made-up-01" }), ok({ text: "Связь, не причина.", kb_id: "sleep-hours" })]);
    expect(await runChain("explain-insight", { text: "x", metric: "sleep", days: 9 }, ENV, d)).toMatchObject({ mode: "ai", model: "model-b", data: { kb_id: "sleep-hours" } });
  });
  it("requires the id for explanations", async () => {
    const d = deps([ok({ text: "без источника" }), ok({ text: "без источника" })]);
    expect((await runChain("explain-insight", { text: "x", metric: "sleep", days: 9 }, ENV, d)).mode).toBe("no-ai");
  });
  it("kb.json mirrors the library cards", () => {
    expect((KB as { id: string }[]).map((e) => e.id)).toEqual(CARDS.map((c) => c.id));
  });
});

describe("helpers and HTTP", () => {
  it("classifies 429 bodies and finds the next daily reset", () => {
    expect(classify429(null)).toEqual({ kind: "minute", retryMs: null });
    expect(nextDailyReset(Date.UTC(2026, 11, 3, 10))).toBe(Date.UTC(2026, 11, 4, 8));
    expect(nextDailyReset(Date.UTC(2026, 11, 3, 7))).toBe(Date.UTC(2026, 11, 3, 8));
  });
  it("answers health, rejects bad input, keeps the key out of responses", async () => {
    const d = deps([ok({ facts: [], goals: [], spheres: {} })]);
    const handle = createHandler(d);
    const health = await (await handle(new Request("http://x/health"), ENV)).json();
    expect(health).toEqual({ ok: true, ai: true, models: ["model-a", "model-b"] });
    expect((await handle(new Request("http://x/v1/parse-story", { method: "POST", body: "{}" }), ENV)).status).toBe(400);
    const res = await handle(new Request("http://x/v1/parse-story", { method: "POST", body: JSON.stringify({ text: "сплю 5 часов" }) }), ENV);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ mode: "ai", model: "model-a" });
    expect(text).not.toContain("test-key");
    expect((d.spy.mock.calls[0] as unknown[])[1]).toMatchObject({ headers: { "x-goog-api-key": "test-key" } });
  });
});
