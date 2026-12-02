import { db as defaultDb, dayKey, type FocusDB } from "./db";
import type { CardId } from "./library";
import { getProfile, saveProfile, type Mode, type Profile } from "./settings";
import { START_MAP_KEY, sanitizeStartMap, type StartMap } from "./startMap";

/** First-run answers: what matters now and what gets in the way. Stored only after consent. */
export type StartGoal = "exams" | "thesis" | "daily" | "work";
export type Blocker = "phone" | "tired" | "stress" | "start";
/** Onboarding question «Что сейчас мешает больше всего?» (added 2026-12; older records have none). */
export type Struggle = "sleep" | "focus" | "stress" | "routine" | "procrastination";

export interface StartInfo {
  goal: StartGoal;
  blocker: Blocker;
  /** Warm-up «Цвет и слово» score (our scale), null when skipped. */
  score: number | null;
  treeName?: string;
  /** Main struggle from the one-question onboarding; absent in older records. */
  struggle?: Struggle;
}

export const START_KEY = "start";
export const TREE_NAME_MAX = 24;
export const START_DAYS = 7;

export const GOALS: { value: StartGoal; label: string; sub: string }[] = [
  { value: "exams", label: "Сессия и экзамены", sub: "Подготовиться вовремя" },
  { value: "thesis", label: "Курсовая или диплом", sub: "Большая работа по шагам" },
  { value: "daily", label: "Учёба каждый день", sub: "Ровный ритм без завалов" },
  { value: "work", label: "Работа", sub: "Глубокая работа без отвлечений" },
];

export const BLOCKERS: { value: Blocker; label: string; sub: string }[] = [
  { value: "phone", label: "Телефон", sub: "Рука сама тянется" },
  { value: "tired", label: "Усталость и сон", sub: "Нет сил сосредоточиться" },
  { value: "stress", label: "Стресс", sub: "Тревожно, мысли скачут" },
  { value: "start", label: "Трудно начать", sub: "Откладываю до последнего" },
];

export const STRUGGLES: { value: Struggle; label: string }[] = [
  { value: "sleep", label: "Сон" },
  { value: "focus", label: "Фокус" },
  { value: "stress", label: "Стресс" },
  { value: "routine", label: "Режим дня" },
  { value: "procrastination", label: "Откладываю дела" },
];

/** Struggle → legacy blocker, so session length and older screens keep working. */
const STRUGGLE_BLOCKER: Record<Struggle, Blocker> = { sleep: "tired", focus: "phone", stress: "stress", routine: "tired", procrastination: "start" };
export const blockerFor = (s: Struggle): Blocker => STRUGGLE_BLOCKER[s];

const STRUGGLE_SET = new Set(STRUGGLES.map((s) => s.value));
const GOAL_SET = new Set(GOALS.map((g) => g.value));
const BLOCKER_SET = new Set(BLOCKERS.map((b) => b.value));

export const modeFor = (goal: StartGoal): Mode => (goal === "work" ? "work" : "study");

/** Suggested focus-session length: short when starting is the hard part. */
export const sessionFor = (s: Pick<StartInfo, "goal" | "blocker">): 15 | 25 | 50 => (s.blocker === "start" ? 15 : s.goal === "work" ? 50 : 25);

export interface PlanPoint {
  title: string;
  text: string;
  href: string;
  /** Library card id (advice is sourced via the card, docs/sources.md). */
  card?: CardId;
  sphere: "mind" | "sleep" | "activity" | "rest" | "caffeine";
}

const CHECKIN_POINT: PlanPoint = {
  title: "Минутка каждый день",
  text: "Через 7 дней покажем, что связано с твоим самочувствием. Связь — ещё не причина.",
  href: "/checkin/",
  card: "correlations",
  sphere: "activity",
};

/** Starter plan per struggle: three small steps, each backed by a library card (docs/sources.md). */
const BY_STRUGGLE: Record<Struggle, PlanPoint[]> = {
  sleep: [
    { title: "Сегодня ляг чуть раньше", text: "Взрослым советуют спать не меньше 7 часов. Свою норму ищи по самочувствию.", href: "/library/", card: "sleep-hours", sphere: "sleep" },
    { title: "Последний кофе — не к вечеру", text: "Кофеин даже за 6 часов до сна был связан с более коротким сном.", href: "/library/", card: "caffeine-timing", sphere: "caffeine" },
    { title: "Отмечай сон в Минутке", text: "Недосып трудно заметить самому. Через 7 дней покажем, как сон связан с твоим днём.", href: "/checkin/", card: "sleep-debt", sphere: "sleep" },
  ],
  focus: [
    { title: "Телефон — вне поля зрения", text: "На время дела убери его в сумку или другую комнату. Проверь, помогает ли тебе.", href: "/focus/", card: "phone", sphere: "caffeine" },
    { title: "Короткие перерывы", text: "Перерывы до 10 минут связаны с бодростью и меньшей усталостью.", href: "/focus/", card: "micro-breaks", sphere: "rest" },
    CHECKIN_POINT,
  ],
  stress: [
    { title: "Минута медленного дыхания", text: "Медленное дыхание связано с более спокойным состоянием. Исследования небольшие.", href: "/breathe/", card: "breathing", sphere: "mind" },
    { title: "Трудно думать — это нормально", text: "Острый стресс связан с ухудшением рабочей памяти. Это знакомая реакция, а не слабость.", href: "/library/", card: "stress", sphere: "mind" },
    { title: "Короткая прогулка", text: "Разовое движение связано с небольшой пользой для мышления. Подойдёт любое привычное.", href: "/library/", card: "exercise", sphere: "activity" },
  ],
  routine: [
    { title: "Одна маленькая привычка", text: "Привычка складывается неделями, и один пропуск её не ломает.", href: "/habits/", card: "habits", sphere: "activity" },
    { title: "План «если — то»", text: "Например: «Если позавтракал(а), то открываю Минутку».", href: "/library/", card: "if-then", sphere: "rest" },
    { title: "Сон как опора дня", text: "Взрослым советуют спать не меньше 7 часов. Начни с того, чтобы лечь чуть раньше.", href: "/library/", card: "sleep-hours", sphere: "sleep" },
  ],
  procrastination: [
    { title: "Начни с 15 минут", text: "И план «если — то»: «Если 18:00, то открываю конспект».", href: "/focus/", card: "if-then", sphere: "mind" },
    { title: "Назови главную помеху", text: "Метод WOOP: желание, результат, препятствие, план. Эффект небольшой или умеренный.", href: "/goals/", card: "woop", sphere: "rest" },
    { title: "Телефон — подальше", text: "На время дела убери его в сумку. Проверь, помогает ли тебе.", href: "/focus/", card: "phone", sphere: "caffeine" },
  ],
};

/**
 * Rule-based (not AI) «неделя старта». With a struggle: three library-backed steps for it.
 * Older records without a struggle: one point from the blocker, one from the goal, one common.
 */
export function startPlan(s: Pick<StartInfo, "goal" | "blocker" | "struggle">): PlanPoint[] {
  if (s.struggle) return BY_STRUGGLE[s.struggle];
  const byGoal: Record<StartGoal, PlanPoint> = {
    exams: { title: "Добавь дату экзамена", text: "На главной появится обратный отсчёт и минуты подготовки к нему.", href: "/", sphere: "rest" },
    thesis: { title: "Разбей работу на шаги", text: "Цель с шагами и планом «если — то» по методу WOOP.", href: "/goals/", card: "woop", sphere: "rest" },
    daily: { title: "Выбери 1–2 маленькие привычки", text: "Привычка складывается за недели, пропуск одного дня её не ломает.", href: "/habits/", card: "habits", sphere: "activity" },
    work: { title: "Сессии по 50 минут с перерывом", text: "Перерывы до 10 минут связаны с бодростью и меньшей усталостью.", href: "/focus/", card: "micro-breaks", sphere: "sleep" },
  };
  const byBlocker: Record<Blocker, PlanPoint> = {
    phone: { title: "Телефон — вне поля зрения", text: "Попробуй на время сессии убрать его в сумку или другую комнату.", href: "/focus/", card: "phone", sphere: "caffeine" },
    tired: { title: "Отмечай сон в Минутке", text: "Через 7 дней покажем, как сон связан с твоим фокусом.", href: "/checkin/", card: "sleep-hours", sphere: "sleep" },
    stress: { title: "Минута дыхания перед учёбой", text: "Медленное дыхание связано с более спокойным состоянием. Исследования небольшие.", href: "/breathe/", card: "breathing", sphere: "mind" },
    start: { title: "Начинай с 15 минут", text: "И план «если — то»: «Если 18:00, то открываю конспект».", href: "/focus/", card: "if-then", sphere: "mind" },
  };
  return [
    byBlocker[s.blocker],
    byGoal[s.goal],
    { title: "Минутка — 30 секунд в день", text: "Через 7 дней увидишь, что связано с твоей концентрацией.", href: "/checkin/", card: "correlations", sphere: "activity" },
  ];
}

export function cleanTreeName(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  // Drop control and invisible format chars (bidi, zero-width); count by code points, not UTF-16 units.
  const t = Array.from(v.replace(/[\p{Cc}\p{Cf}]/gu, "").trim()).slice(0, TREE_NAME_MAX).join("").trim();
  return t || undefined;
}

export function isStart(v: unknown): v is StartInfo {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  const scoreOk = s.score === null || (typeof s.score === "number" && Number.isFinite(s.score) && s.score >= 0 && s.score <= 100);
  return GOAL_SET.has(s.goal as StartGoal) && BLOCKER_SET.has(s.blocker as Blocker) && scoreOk && (s.treeName === undefined || typeof s.treeName === "string") &&
    (s.struggle === undefined || STRUGGLE_SET.has(s.struggle as Struggle));
}

/** Import/storage sanitiser. */
export function sanitizeStart(v: unknown): StartInfo | null {
  if (!isStart(v)) return null;
  const treeName = cleanTreeName(v.treeName);
  return {
    goal: v.goal,
    blocker: v.blocker,
    score: v.score === null ? null : Math.round(v.score),
    ...(treeName ? { treeName } : {}),
    ...(v.struggle ? { struggle: v.struggle } : {}),
  };
}

/** Consent-gated write. */
export async function saveStart(info: StartInfo, db: FocusDB = defaultDb): Promise<StartInfo | null> {
  const clean = sanitizeStart(info);
  if (!clean) return null;
  return db.transaction("rw", db.settings, async () => {
    if (!(await getProfile(db))) return null;
    await db.settings.put({ key: START_KEY, value: clean });
    return clean;
  });
}

/** Consent + answers (+ the start map) in one transaction: never a profile without its start answers. */
export async function completeOnboarding(info: StartInfo, consent: true, db: FocusDB = defaultDb, now = Date.now(), map?: StartMap | null): Promise<Profile> {
  if (consent !== true) throw new Error("Consent is required");
  const clean = sanitizeStart(info);
  if (!clean) throw new Error("Invalid start answers");
  // The map is dated by the same clock as consent.
  const cleanMap = map ? sanitizeStartMap({ ...map, at: now }) : null;
  return db.transaction("rw", db.settings, async () => {
    const profile = await saveProfile(modeFor(clean.goal), consent, db, now);
    await db.settings.put({ key: START_KEY, value: clean });
    if (cleanMap) await db.settings.put({ key: START_MAP_KEY, value: cleanMap });
    return profile;
  });
}

export async function getStartMap(db: FocusDB = defaultDb): Promise<StartMap | null> {
  return sanitizeStartMap((await db.settings.get(START_MAP_KEY))?.value);
}

export async function getStart(db: FocusDB = defaultDb): Promise<StartInfo | null> {
  return sanitizeStart((await db.settings.get(START_KEY))?.value);
}

/** Day 1..7 of the start week, counted in calendar days from consent; null afterwards. */
export function startDay(consentAt: number, today: string = dayKey()): number | null {
  const a = new Date(`${dayKey(new Date(consentAt))}T12:00:00`).getTime();
  const b = new Date(`${today}T12:00:00`).getTime();
  const d = Math.round((b - a) / 86_400_000) + 1;
  return d >= 1 && d <= START_DAYS ? d : null;
}
