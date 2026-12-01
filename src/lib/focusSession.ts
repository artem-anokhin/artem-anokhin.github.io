import { db as defaultDb, dayKey, type FocusDB, type FocusSession } from "./db";
import { getProfile } from "./settings";

/**
 * «Фокус-сессия»: a study timer. The running session lives in settings
 * ("activeSession") so closing the tab doesn't lose it; finished sessions go to
 * the `sessions` table and water the tree (one drop per day with a session).
 */

export const SESSION_LENGTHS = [5, 10, 15, 25, 50] as const;
export type SessionLength = (typeof SESSION_LENGTHS)[number];
const ACTIVE_KEY = "activeSession";

export interface ActiveSession {
  startedAt: number;
  minutes: SessionLength;
  /** Optional «Над чем работаете?» label. */
  task?: string;
  /** Times the user left the app while it ran (page hidden). */
  away?: number;
  /** Joined from a «Учиться вместе» link. */
  together?: true;
}

/** Longest task label we keep. */
export const TASK_MAX = 40;

/** Trims, collapses spaces and caps a task label; empty → undefined. */
export function cleanTask(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = Array.from(v.replace(/\s+/g, " ").trim()).slice(0, TASK_MAX).join("").trim();
  return t || undefined;
}

function isActive(v: unknown): v is ActiveSession {
  if (!v || typeof v !== "object") return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.startedAt === "number" &&
    Number.isFinite(a.startedAt) &&
    SESSION_LENGTHS.includes(a.minutes as SessionLength) &&
    (a.away === undefined || (typeof a.away === "number" && a.away >= 0))
  );
}

/** Milliseconds left (0 when done). */
export function remainingMs(a: ActiveSession, now: number): number {
  return Math.max(0, a.startedAt + a.minutes * 60_000 - now);
}

export async function getActiveSession(db: FocusDB = defaultDb): Promise<ActiveSession | null> {
  const v = (await db.settings.get(ACTIVE_KEY))?.value;
  return isActive(v) ? v : null;
}

export async function startSession(
  minutes: SessionLength,
  db: FocusDB = defaultDb,
  now = Date.now(),
  task?: string,
  together = false,
): Promise<ActiveSession | null> {
  if (!SESSION_LENGTHS.includes(minutes)) return null;
  // Consent check and write in one transaction, so «Удалить все данные» can't race in.
  return db.transaction("rw", db.settings, async () => {
    if (!(await getProfile(db))) return null; // no consent → no storage
    // A session already running (e.g. started in another tab) keeps its timer.
    const running = await getActiveSession(db);
    if (running) return running;
    const label = cleanTask(task);
    const a: ActiveSession = { startedAt: now, minutes, away: 0, ...(label ? { task: label } : {}), ...(together ? { together: true as const } : {}) };
    await db.settings.put({ key: ACTIVE_KEY, value: a });
    return a;
  });
}

/** Counts one «left the app» moment for the running session (no-op when none or time is up). */
export async function markAway(db: FocusDB = defaultDb, now = Date.now()): Promise<ActiveSession | null> {
  return db.transaction("rw", db.settings, async () => {
    const a = await getActiveSession(db);
    if (!a || remainingMs(a, now) <= 0) return a;
    const next = { ...a, away: (a.away ?? 0) + 1 };
    await db.settings.put({ key: ACTIVE_KEY, value: next });
    return next;
  });
}

/** Stops the running session without saving it (gave up early). */
export async function cancelSession(db: FocusDB = defaultDb): Promise<void> {
  await db.settings.delete(ACTIVE_KEY);
}

/** Saves the running session if its time is up. Returns the saved row or null. */
export async function finishSession(db: FocusDB = defaultDb, now = Date.now()): Promise<FocusSession | null> {
  return db.transaction("rw", db.settings, db.sessions, async () => {
    const a = await getActiveSession(db);
    if (!a || remainingMs(a, now) > 0) return null;
    await db.settings.delete(ACTIVE_KEY);
    if (!(await getProfile(db))) return null;
    const task = cleanTask(a.task);
    const row: FocusSession = {
      date: dayKey(new Date(a.startedAt)),
      startedAt: a.startedAt,
      minutes: a.minutes,
      away: a.away ?? 0,
      ...(task ? { task } : {}),
      ...(a.together === true ? { together: true as const } : {}),
    };
    row.id = await db.sessions.add(row);
    return row;
  });
}

/** Minutes of finished sessions per day. */
export function minutesByDay(sessions: FocusSession[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) m.set(s.date, (m.get(s.date) ?? 0) + s.minutes);
  return m;
}

export const FEELS = [
  { value: 1, label: "Трудно", emoji: "😣" },
  { value: 2, label: "Нормально", emoji: "🙂" },
  { value: 3, label: "Отлично", emoji: "🤩" },
] as const;
export const isFeel = (v: unknown): v is 1 | 2 | 3 => v === 1 || v === 2 || v === 3;

/** Saves «Как прошла сессия?» on a finished session. False when not found or bad value. */
export async function rateSession(id: number, feel: number, db: FocusDB = defaultDb): Promise<boolean> {
  if (!isFeel(feel)) return false;
  return (await db.sessions.update(id, { feel })) === 1;
}

/** Recent distinct task labels, newest first. */
export function recentTasks(sessions: FocusSession[], limit = 4): string[] {
  const out: string[] = [];
  for (const s of [...sessions].sort((a, b) => b.startedAt - a.startedAt)) {
    const t = cleanTask(s.task);
    if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

/** Minutes per task label over the given sessions, largest first (unlabelled → «Без названия»). */
export function minutesByTask(sessions: FocusSession[]): { task: string; minutes: number; count: number }[] {
  const m = new Map<string, { task: string; minutes: number; count: number }>();
  for (const s of sessions) {
    const task = cleanTask(s.task) ?? "Без названия";
    const k = task.toLowerCase();
    const e = m.get(k) ?? { task, minutes: 0, count: 0 };
    e.minutes += s.minutes;
    e.count += 1;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.minutes - a.minutes);
}

/** Fewest rated sessions of one length before we show its average. */
export const MIN_RATED = 3;

/** Average «Как прошла сессия?» (1–3) per session length; lengths with < MIN_RATED ratings get null. */
export function feelByLength(sessions: Pick<FocusSession, "minutes" | "feel">[]): { minutes: SessionLength; avg: number | null; rated: number }[] {
  return SESSION_LENGTHS.map((m) => {
    const xs = sessions.filter((s) => s.minutes === m && isFeel(s.feel)).map((s) => s.feel!);
    return { minutes: m, rated: xs.length, avg: xs.length >= MIN_RATED ? xs.reduce((a, b) => a + b, 0) / xs.length : null };
  });
}

/** «Учиться вместе»: a link carries only the start time and length (no task, no data). */
export const JOIN_LATE_MS = 3 * 60_000;

export function togetherLink(origin: string, a: Pick<ActiveSession, "startedAt" | "minutes">): string {
  return `${origin}/focus/?together=${a.startedAt}&m=${a.minutes}`;
}

export type Together = { ok: true; startedAt: number; minutes: SessionLength } | { ok: false; reason: "late" | "future" };

/** Reads `?together=<ms>&m=<min>`; null when absent or malformed. */
export function parseTogether(search: string, now = Date.now()): Together | null {
  const q = new URLSearchParams(search);
  const ts = Number(q.get("together"));
  const m = Number(q.get("m"));
  if (!q.has("together") || !Number.isInteger(ts) || ts <= 0 || !SESSION_LENGTHS.includes(m as SessionLength)) return null;
  if (ts > now + 60_000) return { ok: false, reason: "future" };
  if (now - ts > JOIN_LATE_MS) return { ok: false, reason: "late" };
  return { ok: true, startedAt: Math.min(ts, now), minutes: m as SessionLength };
}
