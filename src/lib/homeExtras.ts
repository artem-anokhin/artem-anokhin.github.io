import { isAnswered, type CheckInData } from "./checkin";
import type { CheckIn, Note } from "./db";
import { plural } from "./plural";
import { TAG_SPHERES, tagCounts } from "./tags";
import { BRANCHES, type UnlockState } from "./unlocks";

/** Calendar days between two "YYYY-MM-DD" keys (b − a), DST-safe. */
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86_400_000);
}

/** Days since the last activity before today; null when there is none or it was recent (<3 days). */
export function awayDays(activityDates: string[], today: string): number | null {
  const past = activityDates.filter((d) => d < today).sort();
  const last = past.at(-1);
  if (!last || activityDates.includes(today)) return null;
  const gap = daysBetween(last, today);
  return gap >= 3 ? gap : null;
}

/** Top tags of the last 7 days across all spheres: «🏊 Плавание ×3». */
export function weekTags(checkins: Pick<CheckIn, "date" | "mind" | "activity" | "work" | "rest" | "sleep" | "food" | "caffeine" | "note">[], today: string, top = 3) {
  const rows = checkins.filter((c) => {
    const d = daysBetween(c.date, today);
    return d >= 0 && d < 7;
  });
  return TAG_SPHERES.flatMap((s) => tagCounts(rows as CheckIn[], s))
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

/** «Неделю / месяц / год назад ты записал(а)»: a note or check-in note from exactly 7, 30 or 365 days ago. */
export function memory(notes: Pick<Note, "text" | "createdAt">[], checkins: Pick<CheckIn, "date" | "note">[], today: string, dayKeyOf: (t: number) => string) {
  for (const [ago, label] of [
    [365, "Год назад"],
    [30, "Месяц назад"],
    [7, "Неделю назад"],
  ] as const) {
    const n = notes.find((x) => daysBetween(dayKeyOf(x.createdAt), today) === ago && x.text.trim());
    if (n) return { label, text: n.text.trim() };
    const c = checkins.find((x) => daysBetween(x.date, today) === ago && x.note?.trim());
    if (c) return { label, text: c.note.trim() };
  }
  return null;
}

/** After a check-in: a tag from today that repeats this week, e.g. «🏊 Плавание — 3-й раз за неделю». */
export function weekEcho(today: CheckIn, checkins: CheckIn[]): string | null {
  const best = weekTags(checkins, today.date, 50)
    .filter((t) => t.count >= 3)
    .find((t) => TAG_SPHERES.some((s) => tagCounts([today], s).some((x) => x.label === t.label && x.emoji === t.emoji)));
  return best ? `${best.emoji} ${best.label} — ${best.count}-й раз за неделю` : null;
}

/** Header greeting by local hour. */
export function greeting(h: number): string {
  if (h >= 5 && h < 12) return "Доброе утро";
  if (h >= 12 && h < 18) return "Добрый день";
  if (h >= 18 && h < 23) return "Добрый вечер";
  return "Доброй ночи";
}

/** Өскін's face on «Сегодня»: happy after today's Минутка, sleepy after a silence, calm otherwise. Never sad. */
export function heroMood(minutkaToday: boolean, away: number | null): "calm" | "happy" | "sleepy" {
  if (minutkaToday) return "happy";
  if (away) return "sleepy";
  return "calm";
}

/** Today's tags as short labels, e.g. «🏊 Плавание» (for the «Минутка готова» echo). */
export function todayTags(c: CheckInData, top = 3): string[] {
  return TAG_SPHERES.flatMap((s) => tagCounts([c], s))
    .slice(0, top)
    .map((t) => `${t.emoji} ${t.label}`);
}

export interface LeafDay {
  date: string;
  /** Mood 1–5 when the mind sphere was answered, else null. */
  mood: number | null;
  checkin: boolean;
  today: boolean;
}

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Last 7 calendar days (oldest → today) with the mood of each Минутка. */
export function weekLeaves(checkins: Pick<CheckIn, "date" | "mind" | "answered">[], today: string): LeafDay[] {
  const base = new Date(`${today}T12:00:00`);
  const out: LeafDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = keyOf(new Date(base.getFullYear(), base.getMonth(), base.getDate() - i));
    const c = checkins.find((x) => x.date === date);
    out.push({ date, checkin: !!c, mood: c && isAnswered(c, "mind") ? c.mind.mood : null, today: i === 0 });
  }
  return out;
}

export interface LeafPath {
  filled: number;
  total: number;
  /** Bold part, e.g. «5 из 7 дней». */
  lead: string;
  /** Rest of the line, e.g. «до первого открытия». */
  rest: string;
}

/** «Путь из листьев»: days with a Минутка towards the first Открытие, then towards the next branch. */
export function leafPath(u: Pick<UnlockState, "daysWithData" | "branch" | "next">): LeafPath {
  const total = 7;
  const days = u.daysWithData;
  const first = BRANCHES.find((b) => b.features.includes("insights"))!;
  if (u.next && u.branch < first.stage) {
    const filled = Math.min(days, first.days);
    return { filled, total, lead: `${filled} из ${first.days} ${plural(first.days, ["дня", "дней", "дней"])}`, rest: "до первого открытия" };
  }
  if (u.next) {
    const from = BRANCHES[u.branch]!.days;
    const span = u.next.branch.days - from;
    const filled = Math.max(0, Math.min(total - 1, Math.round(((days - from) / span) * total)));
    const left = u.next.daysLeft;
    return { filled, total, lead: `Ещё ${left} ${plural(left, ["день", "дня", "дней"])}`, rest: `до ветки «${u.next.branch.name}»` };
  }
  return { filled: total, total, lead: "Сад цветёт", rest: "все ветки открыты" };
}
