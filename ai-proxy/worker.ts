/**
 * FocusAI AI proxy (demo): keeps GEMINI_API_KEY on the server and talks to the Gemini API with plain fetch.
 * Runs as a Cloudflare Worker (`export default`) or locally through server.mjs. No dependencies.
 *
 * POST /v1/parse-story     { text }                      → { facts, goals, spheres, questions, mode? }
 * POST /v1/day-draft       { texts: string[] }           → { facts, kb_id? }
 * POST /v1/explain-insight { text, metric, days }        → { text, kb_id }
 * GET  /health                                          → { ok, models, ai }
 *
 * Every answer is { mode: "ai", model, data } or { mode: "no-ai", reason } — the app then uses its templates.
 */

import KB from "./kb.json" with { type: "json" };

export type Env = { GEMINI_API_KEY?: string; AI_MODELS?: string; ALLOWED_ORIGIN?: string; GEMINI_BASE?: string };
type Task = "parse-story" | "day-draft" | "explain-insight";
type Deps = { fetch: typeof fetch; now: () => number; sleep: (ms: number) => Promise<void>; log: (line: string) => void };

export const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const BASE = "https://generativelanguage.googleapis.com/v1beta";
/** Longest pause for a per-minute 429 before the single retry. */
export const MAX_MINUTE_WAIT_MS = 10_000;
const KB_IDS = new Set((KB as { id: string }[]).map((e) => e.id));

export function parseModels(env: Env): string[] {
  const list = (env.AI_MODELS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length ? list : DEFAULT_MODELS;
}

export const isKbId = (id: unknown): id is string => typeof id === "string" && KB_IDS.has(id);

/** Gemini 429: a per-day quota (switch model until reset) or a per-minute one (wait and retry once). */
export function classify429(body: unknown): { kind: "day" | "minute"; retryMs: number | null } {
  const details = (body as { error?: { details?: unknown[] } })?.error?.details ?? [];
  let kind: "day" | "minute" = "minute";
  let retryMs: number | null = null;
  for (const d of details as Record<string, unknown>[]) {
    for (const v of (d.violations as Record<string, string>[] | undefined) ?? []) {
      if (/per ?day/i.test(`${v.quotaId ?? ""} ${v.quotaMetric ?? ""}`)) kind = "day";
    }
    const delay = typeof d.retryDelay === "string" ? d.retryDelay.match(/^([\d.]+)s$/) : null;
    if (delay) retryMs = Math.round(Number(delay[1]) * 1000);
  }
  return { kind, retryMs };
}

/** Free-tier daily quotas reset at midnight Pacific time (≈ 08:00 UTC). */
export function nextDailyReset(now: number): number {
  const d = new Date(now);
  const reset = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 8);
  return reset > now ? reset : reset + 86_400_000;
}

/* ------------------------------------------------------------ Prompts */

const RULES = [
  "Ты помогаешь студенту в приложении FocusAI. Пиши по-русски, на «ты», коротко и тепло.",
  "Никаких диагнозов, лекарств и медицинских советов. Говори «связано», а не «вызывает».",
  "Не выдумывай фактов о человеке: только то, что есть в его словах.",
  "Отвечай только JSON по заданной схеме, без пояснений и Markdown.",
].join("\n");

const kbBlock = () => `База знаний (ссылаться только на эти id):\n${JSON.stringify(KB)}`;

function prompt(task: Task, input: Record<string, unknown>): { system: string; user: string } {
  if (task === "parse-story")
    return {
      system: `${RULES}
Разбери рассказ человека о себе. Схема:
{"facts":[{"label":"Кто ты|Режим|Сон · факт|Причина|Состояние|...","text":"коротко"}],"goals":["цель"],"spheres":{"sleep|food|caffeine|mind|activity|work|rest":1-10},"questions":[{"text":"вопрос","options":["вариант"]}],"mode":"study|work"}
Только факты и цели, которые человек сам назвал. Оценки сфер — осторожные предложения, только для сфер из рассказа.
Не больше одного уточняющего вопроса, и только если без него не понять важное.`,
      user: String(input.text),
    };
  if (task === "day-draft")
    return {
      system: `${RULES}
Собери черновик Минутки из заметок человека за день. Схема: {"facts":["Сон ~5 ч","Кофе ×3, вечером"],"kb_id":"id записи или null"}
facts — 2–6 коротких чипов только из сказанного. kb_id — запись базы знаний, которая ближе всего к дню, или null.
${kbBlock()}`,
      user: JSON.stringify(input.texts),
    };
  return {
    system: `${RULES}
Объясни простыми словами открытие из личных данных человека: что это связь, а не доказанная причина, и что можно попробовать (1–2 шага из базы знаний).
Схема: {"text":"2–3 предложения","kb_id":"id записи базы знаний"}. kb_id обязателен и должен быть из базы.
${kbBlock()}`,
    user: JSON.stringify({ text: input.text, metric: input.metric, days: input.days }),
  };
}

/* --------------------------------------------------------- Validation */

const str = (v: unknown, max: number) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

function validInput(task: Task, b: Record<string, unknown>): boolean {
  if (task === "parse-story") return str(b.text, 2000);
  if (task === "day-draft") return Array.isArray(b.texts) && b.texts.length > 0 && b.texts.length <= 30 && b.texts.every((t) => str(t, 1000));
  return str(b.text, 500) && str(b.metric, 60) && typeof b.days === "number";
}

/** Model output check. A missing or unknown knowledge-base id discards the answer. */
export function validOutput(task: Task, d: unknown): boolean {
  if (!d || typeof d !== "object") return false;
  const o = d as Record<string, unknown>;
  if (task === "parse-story") return Array.isArray(o.facts);
  if (task === "day-draft") return Array.isArray(o.facts) && o.facts.every((f) => str(f, 80)) && (o.kb_id == null || isKbId(o.kb_id));
  return str(o.text, 800) && isKbId(o.kb_id);
}

/* -------------------------------------------------------------- Chain */

/** Models marked as out of daily quota, until their reset time. Lives as long as the worker instance. */
const exhausted = new Map<string, number>();
export const resetExhausted = () => exhausted.clear();

type Outcome = { mode: "ai"; model: string; data: unknown } | { mode: "no-ai"; reason: string };

export async function runChain(task: Task, input: Record<string, unknown>, env: Env, deps: Deps): Promise<Outcome> {
  if (!env.GEMINI_API_KEY) return { mode: "no-ai", reason: "no-key" };
  const { system, user } = prompt(task, input);
  for (const model of parseModels(env)) {
    const until = exhausted.get(model);
    if (until && until > deps.now()) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      const t0 = deps.now();
      let status = 0;
      try {
        const res = await deps.fetch(`${env.GEMINI_BASE ?? BASE}/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 1024 },
          }),
        });
        status = res.status;
        if (res.status === 429) {
          const { kind, retryMs } = classify429(await res.json().catch(() => null));
          deps.log(JSON.stringify({ t: "ai", task, model, status, limit: kind, ms: deps.now() - t0 }));
          if (kind === "day") {
            exhausted.set(model, nextDailyReset(deps.now()));
            break; // next model
          }
          if (attempt === 0) {
            await deps.sleep(Math.min(retryMs ?? 5000, MAX_MINUTE_WAIT_MS));
            continue; // one retry on the same model
          }
          break;
        }
        if (!res.ok) {
          deps.log(JSON.stringify({ t: "ai", task, model, status, ms: deps.now() - t0 }));
          break;
        }
        const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        const data = JSON.parse(text) as unknown;
        const ok = validOutput(task, data);
        deps.log(JSON.stringify({ t: "ai", task, model, status, valid: ok, ms: deps.now() - t0 }));
        if (ok) return { mode: "ai", model, data };
        break; // invalid answer or unknown KB id: discard, try the next model
      } catch {
        deps.log(JSON.stringify({ t: "ai", task, model, status, error: true, ms: deps.now() - t0 }));
        break;
      }
    }
  }
  return { mode: "no-ai", reason: "chain-exhausted" };
}

/* ------------------------------------------------------------- HTTP */

const TASKS = new Set<Task>(["parse-story", "day-draft", "explain-insight"]);

export function createHandler(deps: Deps) {
  return async function handle(req: Request, env: Env): Promise<Response> {
    const origin = env.ALLOWED_ORIGIN || "*";
    const headers = {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, GET, OPTIONS",
      "access-control-allow-headers": "content-type",
      "cache-control": "no-store",
      vary: "Origin",
    };
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    if (req.method === "GET" && path === "/health") return json({ ok: true, ai: !!env.GEMINI_API_KEY, models: parseModels(env) });
    const task = path.startsWith("/v1/") ? (path.slice(4) as Task) : null;
    if (req.method !== "POST" || !task || !TASKS.has(task)) return json({ error: "not-found" }, 404);
    if (Number(req.headers.get("content-length") ?? 0) > 64_000) return json({ error: "too-large" }, 413);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !validInput(task, body)) return json({ error: "bad-request" }, 400);
    return json(await runChain(task, body, env, deps));
  };
}

const handle = createHandler({
  fetch: (...a) => fetch(...a),
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  log: (line) => console.log(line),
});

const worker = { fetch: handle };
export default worker;
