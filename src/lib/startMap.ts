/**
 * Стартовая карта (DESIGN-HANDOFF «Стартовая карта», «Правила данных»).
 * Pure helpers: wheel of 7 spheres, WHO-5, PSS-4, readiness, the main need, and the merge
 * rules between what the person entered and what was understood from their story.
 * Nothing here touches storage; saving happens once, after consent (start.ts).
 */

import type { SphereKey } from "./checkin";

export const WHEEL: readonly { key: SphereKey; label: string }[] = [
  { key: "sleep", label: "Сон" },
  { key: "food", label: "Питание" },
  { key: "caffeine", label: "Кофеин и вода" },
  { key: "mind", label: "Состояние" },
  { key: "activity", label: "Активность" },
  { key: "work", label: "Учёба и работа" },
  { key: "rest", label: "Отдых" },
];

/** A sphere is «проседает» at or below this value (highlighted on the map). */
export const LOW_SPHERE = 4;

// TODO(pilot): check item wording against the licensed Russian WHO-5 version and agree terms of use.
export const WHO5_ITEMS = [
  "я был(а) в хорошем настроении и бодром расположении духа",
  "я чувствовал(а) себя спокойно и расслабленно",
  "я чувствовал(а) себя бодрым(ой) и полным(ой) сил",
  "я просыпался(ась) свежим(ей) и отдохнувшим(ей)",
  "мой день был наполнен тем, что мне интересно",
] as const;
/** Answer value 5…0 (WHO-5 scale). */
export const WHO5_OPTIONS = [
  { value: 5, label: "Всё время" },
  { value: 4, label: "Большую часть времени" },
  { value: 3, label: "Больше половины времени" },
  { value: 2, label: "Меньше половины времени" },
  { value: 1, label: "Иногда" },
  { value: 0, label: "Никогда" },
] as const;

// TODO(pilot): check PSS-4 Russian wording and conditions of use (Cohen et al., 1983).
export const PSS4_ITEMS = [
  "как часто ты чувствовал(а), что не можешь управлять важными делами в своей жизни?",
  "как часто ты был(а) уверен(а), что справишься со своими личными проблемами?",
  "как часто ты чувствовал(а), что всё идёт так, как ты хочешь?",
  "как часто трудности накапливались так, что ты не мог(ла) с ними справиться?",
] as const;
/** Items 2 and 3 are positively worded and reverse-scored. */
export const PSS4_REVERSED: readonly number[] = [1, 2];
export const PSS4_OPTIONS = [
  { value: 0, label: "Никогда" },
  { value: 1, label: "Почти никогда" },
  { value: 2, label: "Иногда" },
  { value: 3, label: "Довольно часто" },
  { value: 4, label: "Очень часто" },
] as const;

// TODO(psychologist): agree both thresholds before the pilot.
/** WHO-5 total (0–100) at or below which the help card is shown gently (rule, not AI). */
export const WHO5_LOW = 28;
/** PSS-4 total (0–16) from which stress reads «выше среднего». */
export const PSS4_HIGH = 8;

export type Answers = (number | null)[];

/** WHO-5: five items 0–5, raw sum × 4 → 0–100. Null unless every item is answered. */
export function who5Score(a: Answers): number | null {
  if (a.length !== WHO5_ITEMS.length || a.some((v) => v === null || !Number.isInteger(v) || v < 0 || v > 5)) return null;
  return (a as number[]).reduce((s, v) => s + v, 0) * 4;
}

/** PSS-4: four items 0–4, items 2 and 3 reversed → 0–16. Null unless every item is answered. */
export function pss4Score(a: Answers): number | null {
  if (a.length !== PSS4_ITEMS.length || a.some((v) => v === null || !Number.isInteger(v) || v < 0 || v > 4)) return null;
  return (a as number[]).reduce((s, v, i) => s + (PSS4_REVERSED.includes(i) ? 4 - v : v), 0);
}

export function stressLabel(pss4: number | null): string | null {
  if (pss4 === null) return null;
  return pss4 >= PSS4_HIGH ? "выше среднего" : "в пределах обычного";
}

/** Rule-based help card: low wellbeing shows 111 · 150 · психолог вуза. */
export function needsHelp(who5: number | null): boolean {
  return who5 !== null && who5 <= WHO5_LOW;
}

/* --------------------------------------------------------- Rules of data */

export type ValueSource = "user" | "story";
export type WheelEntry = { value: number; source: ValueSource };
export type Wheel = Partial<Record<SphereKey, WheelEntry>>;
/** Sphere estimates understood from the story (proposals, never facts). */
export type Proposed = Partial<Record<SphereKey, number>>;

const KEYS = new Set<string>(WHEEL.map((w) => w.key));
const clamp10 = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) ? Math.max(1, Math.min(10, Math.round(n))) : null);

/**
 * Rules 1–2: story proposals fill only what the person has not set; a value the person
 * entered or confirmed is never overwritten. Proposals carry the «из рассказа» source.
 */
export function mergeWheel(current: Wheel, proposed: Proposed): Wheel {
  const out: Wheel = { ...current };
  for (const [k, raw] of Object.entries(proposed)) {
    if (!KEYS.has(k)) continue;
    const key = k as SphereKey;
    const v = clamp10(raw);
    if (v === null || out[key]?.source === "user") continue;
    out[key] = { value: v, source: "story" };
  }
  return out;
}

/** The person moved a slider: their value wins from now on. */
export function setByUser(wheel: Wheel, key: SphereKey, value: number): Wheel {
  const v = clamp10(value);
  return v === null ? wheel : { ...wheel, [key]: { value: v, source: "user" } };
}

/** «Дальше» on the wheel confirms what is on screen: every shown value becomes the person's own. */
export function confirmWheel(wheel: Wheel): Partial<Record<SphereKey, number>> {
  const out: Partial<Record<SphereKey, number>> = {};
  for (const { key } of WHEEL) if (wheel[key]) out[key] = wheel[key]!.value;
  return out;
}

/** Rule 3: at most two clarifying questions, each skippable; guesses themselves are never kept. */
export const MAX_QUESTIONS = 2;
export function limitQuestions<T>(qs: readonly T[] | undefined): T[] {
  return (qs ?? []).slice(0, MAX_QUESTIONS);
}

/** Rule 4: one gentle clarification when the person's rating and the story differ by ≥ 3 points. */
export const MISMATCH_GAP = 3;
export function findMismatch(wheel: Wheel, proposed: Proposed): { key: SphereKey; user: number; story: number } | null {
  for (const { key } of WHEEL) {
    const e = wheel[key];
    const story = clamp10(proposed[key]);
    if (e?.source === "user" && story !== null && Math.abs(e.value - story) >= MISMATCH_GAP) return { key, user: e.value, story };
  }
  return null;
}

/* ----------------------------------------------------------- Main need */

export type Need = "recovery" | "calm" | "fuel" | "movement" | "structure";

export const NEED_TEXT: Record<Need, { title: string; why: string }> = {
  recovery: { title: "восстановление", why: "Сил уходит больше, чем успевает вернуться. Начнём со сна и отдыха." },
  calm: { title: "спокойствие", why: "Напряжения сейчас много. Начнём с того, что помогает выдохнуть." },
  fuel: { title: "энергия на день", why: "Еда, вода и кофеин сейчас работают против тебя. Начнём с простого режима." },
  movement: { title: "движение", why: "Движения сейчас мало, а оно связано с настроением и фокусом. Начнём с малого." },
  structure: { title: "ритм в делах", why: "Дела наваливаются. Начнём с коротких заходов и плана «если — то»." },
};

export const NEED_OF: Record<SphereKey, Need> = {
  sleep: "recovery",
  rest: "recovery",
  mind: "calm",
  food: "fuel",
  caffeine: "fuel",
  activity: "movement",
  work: "structure",
};

/**
 * The code picks the need (lowest spheres + stress); AI or a template only words it as a hypothesis.
 * Ties go to the order of WHEEL. High stress turns «состояние» into «спокойствие» and adds weight to it.
 */
export function pickNeed(values: Partial<Record<SphereKey, number>>, pss4: number | null): { need: Need; low: { key: SphereKey; value: number }[] } {
  const rated = WHEEL.filter((w) => typeof values[w.key] === "number").map((w) => ({ key: w.key, value: values[w.key]! }));
  const low = [...rated].sort((a, b) => a.value - b.value).slice(0, 3);
  const stressHigh = pss4 !== null && pss4 >= PSS4_HIGH;
  if (!low.length) return { need: stressHigh ? "calm" : "recovery", low };
  // High stress with a low (≤ LOW_SPHERE) mind sphere: calm comes first.
  if (stressHigh && (values.mind ?? 10) <= LOW_SPHERE && !rated.some((r) => (r.key === "sleep" || r.key === "rest") && r.value < values.mind!)) return { need: "calm", low };
  // Otherwise the need whose spheres sag the most (sum of points below the «проседает» line).
  const deficit = new Map<Need, number>();
  for (const r of rated) deficit.set(NEED_OF[r.key], (deficit.get(NEED_OF[r.key]) ?? 0) + Math.max(0, LOW_SPHERE + 1 - r.value));
  const best = [...deficit.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0) return { need: best[0], low };
  const first = low[0]!;
  return { need: NEED_OF[first.key], low };
}

/** Plan points come from the existing «неделя старта» struggles. */
export const NEED_STRUGGLE = { recovery: "sleep", calm: "stress", fuel: "routine", movement: "routine", structure: "procrastination" } as const satisfies Record<Need, string>;

/* ------------------------------------------------------- Stored record */

export interface StartMap {
  /** Time of the first map (retest after 30 days overlays a new one). */
  at: number;
  wheel: Partial<Record<SphereKey, number>>;
  who5: number | null;
  pss4: number | null;
  readiness: number | null;
  need: Need;
  /** Facts and goals the person confirmed («Я понял так» → «Верно»). */
  facts: string[];
  goals: string[];
}

export const START_MAP_KEY = "startMap";
const NEEDS = new Set<string>(Object.keys(NEED_TEXT));
const strs = (v: unknown, max = 12) =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 160)).slice(0, max) : [];
const score = (v: unknown, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null);

/** Storage/import sanitiser. */
export function sanitizeStartMap(v: unknown): StartMap | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Record<string, unknown>;
  if (typeof m.at !== "number" || !Number.isFinite(m.at) || !NEEDS.has(m.need as string)) return null;
  const wheel: Partial<Record<SphereKey, number>> = {};
  if (m.wheel && typeof m.wheel === "object") {
    for (const [k, raw] of Object.entries(m.wheel as Record<string, unknown>)) {
      const n = clamp10(raw);
      if (KEYS.has(k) && n !== null) wheel[k as SphereKey] = n;
    }
  }
  const who5 = score(m.who5, 100);
  return {
    at: m.at,
    wheel,
    who5: who5 !== null && who5 % 4 === 0 ? who5 : null,
    pss4: score(m.pss4, 16),
    readiness: score(m.readiness, 10),
    need: m.need as Need,
    facts: strs(m.facts),
    goals: strs(m.goals, 5),
  };
}
