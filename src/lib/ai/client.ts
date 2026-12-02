/**
 * AI client for the demo proxy (ai-proxy/). Empty NEXT_PUBLIC_AI_PROXY_URL = no-AI mode: every call
 * returns null at once and the app uses its own templates. Crisis wording is checked on the device
 * before any request; such text never leaves the phone.
 */

import { hasCrisisWording } from "../crisis";
import { CARDS, type KnowledgeCard } from "../library";
import { localParse, sanitizeParse, type StoryParse } from "../story";

export const AI_URL = (process.env.NEXT_PUBLIC_AI_PROXY_URL ?? "").trim().replace(/\/+$/, "");
export const aiEnabled = (url = AI_URL) => url.length > 0;

type Task = "parse-story" | "day-draft" | "explain-insight";
export type AiOptions = { url?: string; fetchImpl?: typeof fetch; timeoutMs?: number };

const KB = new Map<string, KnowledgeCard>(CARDS.map((c) => [c.id, c]));
/** The model must cite a knowledge-base record that exists; otherwise its answer is dropped. */
export const kbCard = (id: unknown): KnowledgeCard | null => (typeof id === "string" ? (KB.get(id) ?? null) : null);

const texts = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(texts) : v && typeof v === "object" ? Object.values(v).flatMap(texts) : []);

/** One proxy call. Null in no-AI mode, on crisis wording, on errors, timeouts or a «no-ai» answer. */
export async function callAI(task: Task, payload: Record<string, unknown>, { url = AI_URL, fetchImpl = fetch, timeoutMs = 20_000 }: AiOptions = {}): Promise<{ model: string; data: unknown } | null> {
  if (!aiEnabled(url)) return null;
  if (texts(payload).some(hasCrisisWording)) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${url}/v1/${task}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctl.signal,
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { mode?: string; model?: string; data?: unknown };
    if (body.mode !== "ai" || typeof body.model !== "string") return null;
    if (process.env.NODE_ENV !== "production") console.info(`[ai] ${task} · ${body.model}`);
    return { model: body.model, data: body.data };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** «Расскажи о себе» → «Я понял так»: AI when available, otherwise on-device rules. */
export async function parseStory(text: string, opts?: AiOptions): Promise<StoryParse> {
  const r = await callAI("parse-story", { text }, opts);
  return (r && sanitizeParse(r.data)) ?? localParse(text);
}

/** Evening draft «Я понял так… Верно?»; null → the screen keeps its rule-based draft. */
export async function dayDraft(dayTexts: string[], opts?: AiOptions): Promise<{ facts: string[]; card: KnowledgeCard | null } | null> {
  const r = await callAI("day-draft", { texts: dayTexts }, opts);
  if (!r || !r.data || typeof r.data !== "object") return null;
  const d = r.data as { facts?: unknown; kb_id?: unknown };
  const facts = Array.isArray(d.facts) ? d.facts.filter((f): f is string => typeof f === "string" && f.trim().length > 0).map((f) => f.trim().slice(0, 40)).slice(0, 6) : [];
  if (!facts.length) return null;
  if (d.kb_id != null && !kbCard(d.kb_id)) return null;
  return { facts, card: kbCard(d.kb_id) };
}

/** «Ответ AI» under an Открытие, always tied to a real knowledge-base record. */
export async function explainInsight(insight: { text: string; metric: string; days: number }, opts?: AiOptions): Promise<{ text: string; card: KnowledgeCard } | null> {
  const r = await callAI("explain-insight", insight, opts);
  if (!r || !r.data || typeof r.data !== "object") return null;
  const d = r.data as { text?: unknown; kb_id?: unknown };
  const card = kbCard(d.kb_id);
  if (!card || typeof d.text !== "string" || !d.text.trim()) return null;
  return { text: d.text.trim().slice(0, 600), card };
}
