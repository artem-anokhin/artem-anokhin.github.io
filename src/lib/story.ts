/**
 * «Расскажи о себе» → «Я понял так». The parse is only a proposal: facts and goals wait for «Верно»,
 * sphere estimates are pre-fills marked «из рассказа», questions are capped at two and skippable.
 * `localParse` is the no-AI mode (on-device rules); `sanitizeParse` validates an AI answer.
 */

import { normalize } from "./crisis";
import type { SphereKey } from "./checkin";
import { limitQuestions, type Proposed } from "./startMap";

export interface StoryFact {
  label: string;
  text: string;
}
export interface StoryQuestion {
  text: string;
  options: string[];
}
export interface StoryParse {
  facts: StoryFact[];
  goals: string[];
  spheres: Proposed;
  questions: StoryQuestion[];
  mode?: "study" | "work";
  /** True only for a model answer: then the screen shows «Ответ AI». */
  ai: boolean;
}

export const STORY_MAX = 2000;
const SPHERE_KEYS = new Set<SphereKey>(["sleep", "food", "caffeine", "mind", "activity", "work", "rest"]);

/** On-device rules: a few facts, rough sphere pre-fills and at most one clarifying question. */
export function localParse(text: string): StoryParse {
  const t = normalize(text);
  const facts: StoryFact[] = [];
  const goals: string[] = [];
  const spheres: Proposed = {};

  const study = /(учусь|университет|вуз|курс|студент|пары|сессия)/.test(t);
  const job = /(работаю|работа |на работе|подработ)/.test(t);
  if (study || job) facts.push({ label: "Кто ты", text: study && job ? "Учёба + работа" : study ? "Учёба" : "Работа" });

  const hours = t.match(/(сплю|спал\p{L}*)\D{0,20}?(\d{1,2})(?:\s+(?:до\s+)?(\d{1,2}))?/u);
  if (hours) {
    const lo = Number(hours[2]);
    const hi = hours[3] ? Number(hours[3]) : lo;
    if (lo > 0 && lo <= 14) {
      facts.push({ label: "Сон · факт", text: `~${lo === hi ? lo : `${lo}–${hi}`} ч` });
      spheres.sleep = hi < 6 ? 3 : hi < 7 ? 4 : hi < 8 ? 6 : 8;
    }
  }
  const short = /((мало|плохо|почти не|не)\s+(по)?спал|не высп|недосып|сплю\s+мало)/.test(t);
  if (short && !hours) {
    facts.push({ label: "Сон", text: "Мало спишь" });
    spheres.sleep = 4;
  }
  if (/(поздно|до ночи|до утра|за полночь|ночью)/.test(t)) {
    facts.push({ label: "Сон", text: "Ложишься поздно" });
    spheres.sleep = Math.min(spheres.sleep ?? 5, 5);
  }
  if (/(не хватает времени|нет времени|времени совсем не|не успеваю)/.test(t)) {
    facts.push({ label: "Режим", text: "Мало времени на себя" });
    spheres.rest = 3;
  }
  if (/(кофе|энергетик)/.test(t)) spheres.caffeine = 5;
  if (/((мало|почти не|ничего не|не)\s+(по)?ел|пропуска\p{L}*\s+(завтрак|обед|ужин|еду)|забываю\s+(по)?есть|нет аппетита)/u.test(t)) {
    facts.push({ label: "Питание", text: "Мало ешь" });
    spheres.food = 4;
  }
  if (/(стресс|тревож|нервн|паник|выгора)/.test(t)) {
    facts.push({ label: "Состояние", text: "Много напряжения" });
    spheres.mind = 4;
  }
  const low = /(разбит|настроени\p{L}*\s+(плох|странн|никак|ужасн)|грустн|апати|подавлен|нет сил|вымота|устал)/u.test(t);
  const noDrive = /(ничего не хо|мало чего хо|не хочется ничего|нет желания|нет мотивац|ничего не интерес)/.test(t);
  if (low || noDrive) {
    facts.push({ label: "Состояние", text: low && noDrive ? "Разбитость, мало желания что-то делать" : low ? "Разбитость, мало сил" : "Мало желания что-то делать" });
    spheres.mind = Math.min(spheres.mind ?? 4, 4);
  }

  // One clarifying question, only where the answer changes the plan.
  const questions: StoryQuestion[] = [];
  if (short && !hours) questions.push({ text: "Сколько примерно ты спишь в обычную ночь?", options: ["Меньше 6 ч", "6–7 ч", "7–8 ч", "Больше 8 ч"] });
  else if (low || noDrive) questions.push({ text: "Так чувствуешь себя только сегодня или уже давно?", options: ["Только сегодня", "Пару дней", "Неделю и больше"] });
  if (/(зал|качалк|спорт|трениров|бег)/.test(t)) {
    goals.push(/(хочу|руки не доход|отклады|никак)/.test(t) ? "Начать ходить в зал" : "Спорт");
    spheres.activity = /(хочу|руки не доход|отклады|никак)/.test(t) ? 3 : 6;
  }
  if (/(отклады|прокрастин|не могу начать)/.test(t) && !goals.length) goals.push("Начинать дела без откладывания");

  return { facts, goals, spheres, questions: limitQuestions(questions).slice(0, 1), ...(job && !study ? { mode: "work" as const } : {}), ai: false };
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** Validates a model answer; anything malformed is dropped (the caller falls back to `localParse`). */
export function sanitizeParse(v: unknown): StoryParse | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.facts)) return null;
  const facts = o.facts
    .map((f) => (f && typeof f === "object" ? { label: str((f as StoryFact).label, 40), text: str((f as StoryFact).text, 160) } : null))
    .filter((f): f is StoryFact => !!f?.label && !!f.text)
    .slice(0, 8);
  const goals = Array.isArray(o.goals) ? o.goals.map((g) => str(g, 120)).filter((g): g is string => !!g).slice(0, 3) : [];
  const spheres: Proposed = {};
  if (o.spheres && typeof o.spheres === "object") {
    for (const [k, n] of Object.entries(o.spheres as Record<string, unknown>)) {
      if (SPHERE_KEYS.has(k as SphereKey) && typeof n === "number" && n >= 1 && n <= 10) spheres[k as SphereKey] = Math.round(n);
    }
  }
  const qs = Array.isArray(o.questions) ? o.questions : o.question ? [o.question] : [];
  const questions = limitQuestions(
    qs
      .map((q) => {
        if (!q || typeof q !== "object") return null;
        const text = str((q as StoryQuestion).text, 200);
        const options = Array.isArray((q as StoryQuestion).options) ? (q as StoryQuestion).options.map((x) => str(x, 60)).filter((x): x is string => !!x).slice(0, 4) : [];
        return text ? { text, options } : null;
      })
      .filter((q): q is StoryQuestion => !!q),
  );
  const mode = o.mode === "work" || o.mode === "study" ? o.mode : undefined;
  return { facts, goals, spheres, questions, ...(mode ? { mode } : {}), ai: true };
}
