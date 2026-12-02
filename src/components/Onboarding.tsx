"use client";

import { BookOpen, Check, ChevronLeft, Mic, Pencil } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import type { StroopSummary } from "@/lib/brainTests";
import type { SphereKey } from "@/lib/checkin";
import { HELP_LINES, hasCrisisWording } from "@/lib/crisis";
import { CARDS } from "@/lib/library";
import { cardHref } from "@/lib/libraryLinks";
import { useSpeech } from "@/lib/speech";
import { STRUGGLES, TREE_NAME_MAX, blockerFor, completeOnboarding, startPlan, type StartGoal, type Struggle } from "@/lib/start";
import {
  NEED_OF,
  NEED_STRUGGLE,
  NEED_TEXT,
  PSS4_ITEMS,
  PSS4_OPTIONS,
  WHEEL,
  WHO5_ITEMS,
  WHO5_OPTIONS,
  LOW_SPHERE,
  confirmWheel,
  findMismatch,
  mergeWheel,
  needsHelp,
  pickNeed,
  pss4Score,
  setByUser,
  stressLabel,
  who5Score,
  type Answers,
  type Need,
  type Proposed,
  type StartMap,
  type Wheel,
} from "@/lib/startMap";
import { STORY_MAX, localParse, type StoryFact, type StoryParse } from "@/lib/story";
import { parseStory } from "@/lib/ai/client";
import { tap } from "@/lib/haptics";
import { Orb } from "./brand/Orb";
import { CrisisCard } from "./CrisisCard";
import { Button, Segmented } from "./ui/kit";
import { Radar } from "./onboarding/Radar";
import { WarmUp } from "./onboarding/WarmUp";

type Step = "hello" | "warmup" | "story" | "parsed" | "wheel" | "survey" | "map" | "need" | "plan" | "question" | "fplan";

/** «N из 8» on the story path; the fallback path is three screens. */
const MAIN: Step[] = ["hello", "story", "parsed", "wheel", "survey", "map", "need", "plan"];
const FALLBACK: Step[] = ["hello", "question", "fplan"];

const MODES = [
  { value: "daily", label: "Учусь" },
  { value: "work", label: "Работаю" },
] as const satisfies readonly { value: StartGoal; label: string }[];

const STRUGGLE_SUB: Record<Struggle, string> = {
  sleep: "Ложусь поздно, встаю разбитым",
  focus: "Отвлекаюсь, не могу сосредоточиться",
  stress: "Тревожно, много всего навалилось",
  routine: "Всё сбито: еда, сон, пары",
  procrastination: "Знаю, что надо, но не начинаю",
};
const STRUGGLE_TINT: Record<Struggle, string> = { sleep: "bg-t1", focus: "bg-t5", stress: "bg-t4", routine: "bg-t2", procrastination: "bg-t3" };
const HINTS = ["Чем занят", "Как спишь", "Что откладываешь", "Что тревожит", "Чего хочется"];
const SURVEY_PARTS = ["who5", "pss4", "ready"] as const;
type Part = (typeof SURVEY_PARTS)[number];
const WHEEL_LABEL = Object.fromEntries(WHEEL.map((w) => [w.key, w.label])) as Record<SphereKey, string>;
const TINTS = ["glass", "bg-t2", "bg-t3"];

export type StoryParser = (text: string) => Promise<StoryParse>;
/** AI through the proxy when configured, on-device rules otherwise (and on any failure). */
const defaultParser: StoryParser = (text) => parseStory(text);

/**
 * First run (DESIGN-HANDOFF «Онбординг»): hello → story → «Я понял так» → wheel → survey → map → need → plan,
 * or hello → one question → plan. Everything stays in memory until consent on the last screen;
 * then profile, answers and the start map are written in one transaction.
 */
export function Onboarding({ onDone, parse = defaultParser }: { onDone: () => void; parse?: StoryParser }) {
  const [step, setStep] = useState<Step>("hello");
  const [fallback, setFallback] = useState(false);
  const [name, setName] = useState("");
  const [warm, setWarm] = useState<StroopSummary | null>(null);
  // Story
  const [story, setStory] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsed, setParsed] = useState<StoryParse | null>(null);
  const [facts, setFacts] = useState<StoryFact[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  // Map
  const [wheel, setWheel] = useState<Wheel>({});
  const [proposed, setProposed] = useState<Proposed>({});
  const [mismatchDone, setMismatchDone] = useState(false);
  const [who5, setWho5] = useState<Answers>(() => WHO5_ITEMS.map(() => null));
  const [pss4, setPss4] = useState<Answers>(() => PSS4_ITEMS.map(() => null));
  const [ready, setReady] = useState<number | null>(null);
  const [part, setPart] = useState<Part>("who5");
  const [item, setItem] = useState(0);
  const [needPick, setNeedPick] = useState<Need | null>(null);
  const [needOther, setNeedOther] = useState(false);
  // Fallback & finish
  const [struggle, setStruggle] = useState<Struggle | null>(null);
  const [goal, setGoal] = useState<StartGoal>("daily");
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const finishing = useRef(false);
  const speech = useSpeech((t) => setStory((v) => (v ? `${v} ${t}` : t).slice(0, STORY_MAX)));

  const go = (s: Step) => {
    setStep(s);
    window.scrollTo?.(0, 0);
  };

  const crisis = hasCrisisWording(story) || facts.some((f) => hasCrisisWording(f.text)) || Object.values(answers).some(hasCrisisWording);
  const values = confirmWheel(wheel);
  const who5Total = who5Score(who5);
  const pss4Total = pss4Score(pss4);
  const auto = pickNeed(Object.keys(values).length ? values : (proposed as Partial<Record<SphereKey, number>>), pss4Total);
  const need = needPick ?? auto.need;
  const planStruggle: Struggle | null = fallback ? struggle : NEED_STRUGGLE[need];
  const plan = planStruggle ? startPlan({ goal, blocker: blockerFor(planStruggle), struggle: planStruggle }) : [];

  async function submitStory() {
    const text = story.trim();
    if (!text) return;
    setParsing(true);
    // Crisis words are caught on the device: such a story never leaves it.
    const p = crisis ? localParse(text) : await parse(text).catch(() => localParse(text));
    setParsing(false);
    setParsed(p);
    setFacts(p.facts);
    setAnswers({});
    setProposed(p.spheres);
    setWheel((w) => mergeWheel(w, p.spheres));
    if (p.mode === "work") setGoal("work");
    go("parsed");
  }

  async function finish() {
    if (!consent || !planStruggle || finishing.current) return;
    finishing.current = true;
    setSaving(true);
    setError(false);
    const confirmed = [...facts.map((f) => `${f.label}: ${f.text}`), ...Object.values(answers).filter(Boolean)];
    const hasMap = Object.keys(values).length > 0 || who5Total !== null || pss4Total !== null || ready !== null;
    const map: StartMap | null =
      !fallback && hasMap ? { at: 0, wheel: values, who5: who5Total, pss4: pss4Total, readiness: ready, need, facts: confirmed, goals: parsed?.goals ?? [] } : null;
    try {
      await completeOnboarding({ goal, blocker: blockerFor(planStruggle), struggle: planStruggle, score: warm?.score ?? null, treeName: name }, consent, undefined, undefined, map);
      tap("success");
      onDone();
    } catch {
      setError(true);
      setSaving(false);
      finishing.current = false;
    }
  }

  if (step === "warmup") {
    return (
      <WarmUp
        onDone={(s) => {
          setWarm(s);
          go("story");
        }}
        onSkip={() => go("story")}
      />
    );
  }

  const path = fallback ? FALLBACK : MAIN;
  const idx = Math.max(0, path.indexOf(step));
  const back: Partial<Record<Step, Step>> = {
    story: "hello",
    parsed: "story",
    wheel: parsed ? "parsed" : "story",
    survey: "wheel",
    map: "survey",
    need: "map",
    plan: Object.keys(values).length || who5Total !== null ? "need" : "wheel",
    question: parsed ? "story" : "hello",
    fplan: "question",
  };
  const toFallback = () => {
    setFallback(true);
    go("question");
  };

  let body: ReactNode = null;
  let cta: ReactNode = null;

  if (step === "hello") {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="relative grid size-[236px] place-items-center rounded-full border border-white/95 bg-white/35">
          <span aria-hidden className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(201,185,250,.5),transparent_70%)]" />
          <Orb size={180} animated glow />
        </div>
        <h1 className="type-display text-ink">Привет! Давай вырастим твой росток</h1>
        <p className="max-w-[20rem] text-[15px] font-semibold text-muted">Минута в день — и ты начнёшь понимать, что помогает именно тебе.</p>
        <label className="glass mt-2 block w-full p-4 text-left">
          <span className="mb-2 block text-[13px] font-bold text-muted">Как назовём росток?</span>
          <input
            id="tree-name"
            value={name}
            maxLength={TREE_NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            placeholder="Фоку"
            className="w-full rounded-[14px] bg-surface-solid p-3.5 text-[16px] font-bold text-ink placeholder:text-muted focus:shadow-[inset_0_0_0_2px_var(--color-accent-text)] focus:outline-none"
          />
        </label>
      </div>
    );
    cta = (
      <>
        <Button full onClick={() => go("story")}>
          Дальше
        </Button>
        <Button variant="secondary" full className="mt-2" onClick={() => go("warmup")}>
          Разминка «Цвет и слово» · 1 мин
        </Button>
      </>
    );
  }

  if (step === "story") {
    body = (
      <>
        <h1 className="mt-2 type-display text-ink">Расскажи о себе</h1>
        <p className="mt-2 text-[14px] font-semibold text-muted">Как другу. {speech.supported ? "Голосом или текстом" : "Текстом"} — как удобнее. Можно про это:</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {HINTS.map((h) => (
            <button key={h} type="button" onClick={() => setStory((v) => `${v}${v && !v.endsWith(" ") ? " " : ""}${h}: `)} className="choice h-9 rounded-full px-3.5 text-[13px]">
              {h}
            </button>
          ))}
        </div>
        <div className="glass mt-3 p-4">
          <label htmlFor="story" className="eyebrow block">
            {speech.listening ? "Пишу за тобой" : "Твой рассказ"}
          </label>
          <textarea
            id="story"
            rows={7}
            maxLength={STORY_MAX}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            placeholder="Например: учусь на втором курсе, сплю часов шесть, хочу начать ходить в зал…"
            className="mt-2 w-full resize-none bg-transparent text-[15px] leading-[1.5] text-ink placeholder:text-muted focus:outline-none"
          />
          {speech.supported && (
            <div className="flex items-center gap-3 border-t border-line pt-3">
              <button type="button" onClick={speech.toggle} aria-pressed={speech.listening} aria-label={speech.listening ? "Остановить запись" : "Рассказать голосом"} className="orb grid size-11 place-items-center">
                <Mic aria-hidden size={20} className="text-[#1a1530]" />
              </button>
              <span className="text-[13px] font-semibold text-muted">{speech.listening ? "Слушаю…" : "Рассказать голосом"}</span>
            </div>
          )}
        </div>
        {speech.error && (
          <p role="status" className="mt-2 text-[12px] font-semibold text-muted">
            {speech.error}
          </p>
        )}
        {crisis && (
          <div className="mt-3">
            <CrisisCard />
          </div>
        )}
        <p className="mt-3 text-center text-[11px] text-muted">{speech.supported && "Голос сразу превращается в текст, запись не хранится. "}Ничего не сохраняется без твоего «верно».</p>
      </>
    );
    cta = (
      <>
        <Button full disabled={!story.trim() || parsing} onClick={submitStory}>
          {parsing ? "Слушаю внимательно…" : "Готово"}
        </Button>
        <button type="button" onClick={toFallback} className="mt-2 flex min-h-11 w-full items-center justify-center text-[13px] font-bold text-muted underline">
          Не хочу рассказывать — выбрать из списка
        </button>
      </>
    );
  }

  if (step === "parsed" && parsed) {
    const qs = parsed.questions;
    body = (
      <>
        <div className="mt-2 flex items-center justify-between gap-2">
          <h1 className="type-display text-ink">Я понял так</h1>
          {parsed.ai && <span className="rounded-full bg-t1 px-3 py-1.5 text-[12px] font-bold text-ink">Ответ AI</span>}
        </div>
        <p className="mt-1 text-[14px] font-semibold text-muted">Факты и цели из рассказа. Оценки сфер — на следующем шаге.</p>
        <ul className="glass mt-3 px-4 py-1">
          {facts.length === 0 && parsed.goals.length === 0 && <li className="py-3 text-[14px] text-muted">Пока ничего не выделил — можно поправить рассказ или идти дальше.</li>}
          {facts.map((f, i) => (
            <li key={i} className="flex items-center gap-2 border-b border-line py-3 last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold tracking-[0.06em] text-muted uppercase">{f.label}</p>
                {editing === i ? (
                  <input
                    aria-label={`Изменить: ${f.label}`}
                    autoFocus
                    value={f.text}
                    maxLength={160}
                    onChange={(e) => setFacts((fs) => fs.map((x, n) => (n === i ? { ...x, text: e.target.value } : x)))}
                    onBlur={() => setEditing(null)}
                    className="w-full rounded-lg bg-surface-solid px-2 py-1 text-[15px] font-bold text-ink focus:outline-none"
                  />
                ) : (
                  <p className="text-[15px] font-bold text-ink">{f.text}</p>
                )}
              </div>
              <button type="button" aria-label={`Поправить: ${f.label}`} onClick={() => setEditing(editing === i ? null : i)} className="grid size-9 place-items-center rounded-full text-muted">
                <Pencil aria-hidden size={16} />
              </button>
            </li>
          ))}
          {parsed.goals.map((g) => (
            <li key={g} className="border-b border-line py-3 last:border-b-0">
              <p className="text-[11px] font-extrabold tracking-[0.06em] text-muted uppercase">Цель</p>
              <p className="text-[15px] font-bold text-ink">{g}</p>
            </li>
          ))}
        </ul>
        {qs.map((q, n) => (
          <div key={q.text} className="mt-3 rounded-card bg-t1 p-4">
            <div className="flex items-center gap-2">
              <Orb size={22} />
              <p className="eyebrow">{qs.length > 1 ? `Уточню · ${n + 1} из ${qs.length}` : "Уточню одно"}</p>
            </div>
            <h2 className="mt-2 text-[16px] font-extrabold text-ink">{q.text}</h2>
            {q.options.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {q.options.map((o) => (
                  <button key={o} type="button" aria-pressed={answers[n] === o} onClick={() => setAnswers((a) => ({ ...a, [n]: o }))} className="choice h-9 rounded-full px-3.5 text-[13px]">
                    {o}
                  </button>
                ))}
              </div>
            )}
            <input
              aria-label="Ответить своими словами"
              placeholder="или ответить своими словами"
              maxLength={160}
              value={answers[n] && !q.options.includes(answers[n]!) ? answers[n] : ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [n]: e.target.value }))}
              className="mt-2.5 w-full rounded-full bg-chip px-4 py-2.5 text-[14px] text-ink placeholder:text-muted focus:outline-none"
            />
          </div>
        ))}
        {crisis && (
          <div className="mt-3">
            <CrisisCard />
          </div>
        )}
        {qs.length > 0 && <p className="mt-3 text-center text-[11px] text-muted">Если чего-то не хватает, переспрошу — не больше двух вопросов. Можно пропустить.</p>}
      </>
    );
    cta = (
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => go("wheel")}>Верно, дальше</Button>
        <Button variant="secondary" onClick={() => go("story")}>
          Поправить
        </Button>
      </div>
    );
  }

  if (step === "wheel") {
    const mm = mismatchDone ? null : findMismatch(wheel, proposed);
    body = (
      <>
        <p className="eyebrow mt-2">Стартовая карта · 1/3</p>
        <h1 className="mt-1 type-display text-ink">Как у тебя сейчас в каждой сфере?</h1>
        <p className="mt-2 text-[14px] font-semibold text-muted">
          От 1 до 10. {Object.keys(proposed).length > 0 ? "Часть заполнена по рассказу — твой ответ всегда главнее." : "Отметь, что откликается; можно пропустить."}
        </p>
        <ul className="glass mt-3 space-y-3.5 px-4 py-4">
          {WHEEL.map((w) => {
            const e = wheel[w.key];
            return (
              <li key={w.key}>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`wheel-${w.key}`} className="text-[15px] font-extrabold text-ink">
                    {w.label}
                  </label>
                  <span className="flex items-center gap-2">
                    {e?.source === "story" && <span className="rounded-full bg-t1 px-2.5 py-1 text-[11px] font-bold text-ink">из рассказа</span>}
                    <b className="w-6 text-right tabular-nums">{e ? e.value : "—"}</b>
                  </span>
                </div>
                <input
                  id={`wheel-${w.key}`}
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={e?.value ?? 5}
                  onChange={(ev) => setWheel((wh) => setByUser(wh, w.key, Number(ev.target.value)))}
                  className={`mt-1.5 w-full ${e && e.value <= LOW_SPHERE ? "accent-[#e8679a]" : "accent-[#9d8cf0]"} ${e ? "" : "opacity-40"}`}
                />
                {mm?.key === w.key && (
                  <div role="group" aria-label="Уточнение" className="mt-2 rounded-2xl bg-t1 p-3">
                    <p className="text-[13px] text-ink">
                      По рассказу сфера «{w.label.toLowerCase()}» выглядит на {mm.story}, а ты оценил(а) её на {mm.user}. Тебе хватает или уже привык(ла)?
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button type="button" className="choice h-9 rounded-full px-3 text-[12px]" onClick={() => setMismatchDone(true)}>
                        Хватает, оставить {mm.user}
                      </button>
                      <button
                        type="button"
                        className="choice h-9 rounded-full px-3 text-[12px]"
                        onClick={() => {
                          setWheel((wh) => setByUser(wh, w.key, mm.story));
                          setMismatchDone(true);
                        }}
                      >
                        Привык — поставлю {mm.story}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </>
    );
    cta = (
      <>
        <Button
          full
          onClick={() => {
            // «Дальше» confirms what is on screen: from now on these are the person's own values.
            setWheel((wh) => Object.fromEntries(Object.entries(wh).map(([k, e]) => [k, { value: e!.value, source: "user" }])) as Wheel);
            go("survey");
          }}
        >
          Дальше
        </Button>
        <button type="button" onClick={() => go("plan")} className="mt-2 flex min-h-11 w-full items-center justify-center text-[13px] font-bold text-muted underline">
          Пропустить карту
        </button>
      </>
    );
  }

  if (step === "survey") {
    const nextPart = () => {
      const i = SURVEY_PARTS.indexOf(part);
      if (i < SURVEY_PARTS.length - 1) {
        setPart(SURVEY_PARTS[i + 1]!);
        setItem(0);
      } else go("map");
    };
    const answer = (list: Answers, set: (a: Answers) => void, total: number, v: number) => {
      set(list.map((x, n) => (n === item ? v : x)));
      if (item < total - 1) setItem(item + 1);
      else nextPart();
    };
    const done = (a: Answers) => a.filter((x) => x !== null).length;
    const tabs: [Part, string][] = [
      ["who5", `Самочувствие ${done(who5)}/5`],
      ["pss4", `Стресс ${done(pss4)}/4`],
      ["ready", "Готовность"],
    ];
    body = (
      <>
        <p className="eyebrow mt-2">Стартовая карта · 2/3</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Части опроса">
          {tabs.map(([p, l]) => (
            <button
              key={p}
              type="button"
              aria-pressed={part === p}
              onClick={() => {
                setPart(p);
                setItem(0);
              }}
              className="choice h-9 rounded-full px-3.5 text-[13px]"
            >
              {l}
            </button>
          ))}
        </div>
        {part === "ready" ? (
          <>
            <h1 className="mt-4 text-[26px] leading-[1.1] font-extrabold tracking-[-0.04em] text-ink">Насколько ты готов(а) что-то менять в ближайшие недели?</h1>
            <p className="mt-2 text-[13px] font-semibold text-muted">0 — совсем не готов(а), 10 — готов(а) начать сегодня</p>
            <div className="mt-4 grid grid-cols-6 gap-1.5" role="group" aria-label="Готовность от 0 до 10">
              {Array.from({ length: 11 }, (_, n) => (
                <button key={n} type="button" aria-pressed={ready === n} onClick={() => setReady(n)} className="choice h-11 rounded-full text-[15px] tabular-nums">
                  {n}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="mt-4 text-[13px] font-bold text-muted">
              {part === "who5" ? "За последние две недели…" : "За последний месяц…"} · {item + 1} из {part === "who5" ? WHO5_ITEMS.length : PSS4_ITEMS.length}
            </p>
            <h1 className="mt-1 text-[26px] leading-[1.1] font-extrabold tracking-[-0.04em] text-ink">{part === "who5" ? WHO5_ITEMS[item] : PSS4_ITEMS[item]}</h1>
            <div className="mt-4 grid gap-2" role="radiogroup" aria-label="Ответ">
              {(part === "who5" ? WHO5_OPTIONS : PSS4_OPTIONS).map((o) => {
                const list = part === "who5" ? who5 : pss4;
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={list[item] === o.value}
                    onClick={() => (part === "who5" ? answer(who5, setWho5, WHO5_ITEMS.length, o.value) : answer(pss4, setPss4, PSS4_ITEMS.length, o.value))}
                    className="choice min-h-12 rounded-[18px] px-4 text-left text-[15px]"
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <p className="mt-4 text-center text-[11px] text-muted">
          {part === "who5" ? "Опросник благополучия WHO-5" : part === "pss4" ? "Короткая шкала стресса PSS-4" : "Готовность к изменениям"} · не диагноз · можно пропустить
        </p>
      </>
    );
    cta = (
      <Button full onClick={nextPart}>
        Дальше
      </Button>
    );
  }

  if (step === "map") {
    const low = WHEEL.filter((w) => (values[w.key] ?? 11) <= LOW_SPHERE)
      .map((w) => ({ label: w.label, v: values[w.key]! }))
      .sort((a, b) => a.v - b.v);
    body = (
      <>
        <p className="eyebrow mt-2">Стартовая карта · 3/3</p>
        <h1 className="mt-1 type-display text-ink">Твоя карта сейчас</h1>
        <div className="mt-2">
          <Radar values={values} />
        </div>
        {low.length > 0 && (
          <div className="rounded-card bg-t4 px-4 py-3.5">
            <p className="eyebrow !text-low">Здесь проседает</p>
            <p className="mt-1 text-[14px] font-bold text-ink">{low.map((l) => `${l.label} ${l.v}`).join(" · ")}</p>
          </div>
        )}
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div className="glass p-3">
            <p className="text-[11px] font-bold text-muted">Самочувствие</p>
            <b className="text-[20px] tracking-[-0.03em]">
              {who5Total ?? "—"}
              <span className="text-[12px] text-muted">/100</span>
            </b>
          </div>
          <div className="glass p-3">
            <p className="text-[11px] font-bold text-muted">Стресс</p>
            <b className="text-[15px] leading-5">{stressLabel(pss4Total) ?? "—"}</b>
          </div>
          <div className="glass p-3">
            <p className="text-[11px] font-bold text-muted">Готовность</p>
            <b className="text-[20px] tracking-[-0.03em]">
              {ready ?? "—"}
              <span className="text-[12px] text-muted">/10</span>
            </b>
          </div>
        </div>
        {needsHelp(who5Total) && (
          <div className="mt-3">
            <CrisisCard />
          </div>
        )}
        <p className="mt-3 text-center text-[11px] text-muted">Это твоя стартовая точка. Через 30 дней нарисуем карту заново и сравним.</p>
      </>
    );
    cta = (
      <Button full onClick={() => go("need")}>
        Что мне сейчас нужно?
      </Button>
    );
  }

  if (step === "need") {
    const t = NEED_TEXT[need];
    const rows: [string, string][] = [
      ...auto.low.filter((l) => l.value <= LOW_SPHERE + 1).map((l): [string, string] => [WHEEL_LABEL[l.key], `${l.value} из 10`]),
      ...(pss4Total !== null ? [["Стресс", stressLabel(pss4Total)!] as [string, string]] : []),
      ...(who5Total !== null ? [["Самочувствие", `${who5Total} из 100`] as [string, string]] : []),
    ];
    body = (
      <>
        <p className="eyebrow mt-2">Главная потребность</p>
        <h1 className="mt-1 type-display text-ink">Похоже, тебе сейчас больше всего нужно {t.title}</h1>
        <div className="card-dark mt-4 p-5">
          <h2 className="text-[16px] font-extrabold">Почему я так думаю</h2>
          {rows.length > 0 && (
            <dl className="mt-3 space-y-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 text-[14px]">
                  <dt className="text-dark-muted">{k}</dt>
                  <dd className="font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-[13px] leading-[1.45] text-dark-muted">{t.why} Это гипотеза, а не диагноз — поправь, если не так.</p>
        </div>
        {(() => {
          const next = auto.low.map((l) => NEED_OF[l.key]).find((n) => n !== need);
          return (
            <div className="mt-3 space-y-2">
              {next && (
                <div className="flex items-center gap-3 rounded-card bg-t2 p-4">
                  <span aria-hidden className="size-9 shrink-0 rounded-[12px] bg-leaf" />
                  <p className="text-[13px] text-ink-2">
                    <b className="block text-[15px] text-ink">Следом: {NEED_TEXT[next].title}</b>
                    Вернёмся к этому через неделю.
                  </p>
                </div>
              )}
              {ready !== null && (
                <div className="glass flex items-center gap-3 p-4">
                  <span aria-hidden className="size-9 shrink-0 rounded-[12px] bg-t1" />
                  <p className="text-[13px] text-ink-2">
                    <b className="block text-[15px] text-ink">Готовность {ready} из 10</b>
                    {ready >= 7 ? "Ты настроен(а) менять — начнём с малого, чтобы не перегореть." : ready >= 4 ? "Начнём с одного маленького шага." : "Начнём совсем мягко: только замечать."}
                  </p>
                </div>
              )}
            </div>
          );
        })()}
        {needOther && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Что нужно на самом деле">
            {(Object.keys(NEED_TEXT) as Need[]).map((n) => (
              <button key={n} type="button" aria-pressed={need === n} onClick={() => setNeedPick(n)} className="choice h-10 rounded-full px-3.5 text-[13px]">
                {NEED_TEXT[n].title}
              </button>
            ))}
          </div>
        )}
      </>
    );
    cta = (
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => go("plan")}>Да, собрать план</Button>
        <Button variant="secondary" onClick={() => setNeedOther(true)}>
          Не совсем
        </Button>
      </div>
    );
  }

  if (step === "question") {
    body = (
      <>
        <h1 className="mt-2 type-display text-ink">Что сейчас мешает больше всего?</h1>
        <p className="mt-2 text-[14px] font-semibold text-muted">Выбери одно — остальное настроим потом.</p>
        <div className="mt-4 grid gap-2" role="radiogroup" aria-label="Что сейчас мешает больше всего?">
          {STRUGGLES.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={struggle === o.value} onClick={() => setStruggle(o.value)} className="choice rounded-[20px] px-4 py-3 text-left">
              <span className="flex items-center gap-3">
                <span aria-hidden className={`size-10 shrink-0 rounded-[12px] ${STRUGGLE_TINT[o.value]}`} />
                <span>
                  <span className="block text-[16px] font-extrabold">{o.label}</span>
                  <span className="block text-[13px] font-medium opacity-80">{STRUGGLE_SUB[o.value]}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
        <p aria-hidden className="mt-6 mb-2 text-[13px] font-bold text-muted">
          Ты сейчас больше…
        </p>
        <Segmented label="Ты сейчас больше…" options={MODES} value={goal === "work" ? "work" : "daily"} onChange={setGoal} className="max-w-[280px]" />
      </>
    );
    cta = (
      <Button full disabled={!struggle} onClick={() => go("fplan")}>
        Дальше
      </Button>
    );
  }

  if (step === "plan" || step === "fplan") {
    const label = fallback ? STRUGGLES.find((s) => s.value === struggle)?.label.toLowerCase() : NEED_TEXT[need].title;
    body = (
      <>
        <h1 className="mt-2 type-display text-ink">{fallback ? `Твой план на неделю: ${label}` : "Твой план на неделю"}</h1>
        {!fallback && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-on-ink">Главное сейчас: {label}</span>
            {parsed?.goals[0] && <span className="text-[13px] font-bold text-muted">ещё: {parsed.goals[0].toLowerCase()}</span>}
          </div>
        )}
        <ol className="mt-3 space-y-2" aria-label="План на неделю">
          {plan.map((p, i) => {
            const sources = p.card ? CARDS.find((c) => c.id === p.card)?.sources.map((s) => s.name) : undefined;
            return (
              <li key={p.title} className={`flex gap-3 rounded-card p-4 ${TINTS[i] ?? "glass"}`}>
                <b aria-hidden className="w-6 shrink-0 text-[22px] font-extrabold">
                  {i + 1}
                </b>
                <div className="min-w-0">
                  <h2 className="type-body-strong text-ink">{p.title}</h2>
                  <p className="mt-0.5 text-[13px] text-ink-2">{p.text}</p>
                  {sources && <p className="mt-0.5 text-[12px] text-muted">Источник: {sources.join(" · ")}</p>}
                  {p.card && (
                    <a href={cardHref(p.card)} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-[13px] font-bold text-accent-text">
                      <BookOpen aria-hidden size={16} /> Почему так
                      <span className="sr-only"> (откроется в новой вкладке)</span>
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-center text-[11px] text-muted">Общий совет · у каждого шага есть источник в базе знаний · не ответ AI</p>
        <div className="mt-3 rounded-card bg-t1 p-4">
          <p className="text-[13px] text-ink">Только на устройстве, без аккаунта. Можно выгрузить или удалить в любой момент. До согласия ничего не сохраняется.</p>
          <label className="relative mt-3 flex min-h-12 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="peer absolute top-1/2 left-0 m-0 size-6 -translate-y-1/2 cursor-pointer opacity-0" />
            <span
              aria-hidden
              className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-surface-solid text-on-ink shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] transition-colors peer-checked:bg-ink peer-checked:shadow-none peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring"
            >
              {consent && <Check size={16} strokeWidth={3} className="animate-pop" />}
            </span>
            <span className="text-[14px] font-semibold text-ink">Я согласен(на) хранить ответы на этом устройстве для личной статистики</span>
          </label>
          <a href="/privacy/" target="_blank" rel="noopener" className="inline-flex min-h-9 items-center text-[13px] font-bold text-accent-text">
            Политика конфиденциальности
            <span className="sr-only"> (откроется в новой вкладке)</span>
          </a>
        </div>
        <div className="mt-3 rounded-card bg-t4 p-4">
          <h2 className="type-body-strong text-ink">Если станет тяжело</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
            {HELP_LINES.map((l) => (
              <a key={l.phone} href={`tel:${l.phone}`} aria-label={`${l.phone}, ${l.label}`} className="inline-flex h-9 items-center rounded-full bg-chip px-3.5 font-extrabold text-ink">
                {l.phone}
              </a>
            ))}
            <span>или психолог вуза — всегда в меню.</span>
          </p>
          <p className="mt-2 text-[12px] font-bold text-muted">Не является медицинской консультацией</p>
        </div>
        {error && (
          <p role="alert" className="mt-2 type-caption text-danger">
            Не удалось сохранить. Попробуй ещё раз.
          </p>
        )}
      </>
    );
    cta = (
      <Button full disabled={!consent || saving || !planStruggle} onClick={finish}>
        Посадить росток
      </Button>
    );
  }

  const prev = back[step];
  return (
    <div className="min-h-dvh text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
        <header className="box-content flex h-14 shrink-0 items-center gap-3 px-5 pt-[env(safe-area-inset-top)]">
          {prev ? (
            <button type="button" aria-label="Назад" onClick={() => go(prev)} className="grid size-10 shrink-0 place-items-center rounded-full bg-chip text-ink">
              <ChevronLeft aria-hidden size={22} />
            </button>
          ) : (
            <span className="size-10 shrink-0" />
          )}
          <div className="h-1.5 flex-1 rounded-full bg-chip" aria-hidden>
            <div className="h-1.5 rounded-full bg-ink transition-[width] duration-300" style={{ width: `${((idx + 1) / path.length) * 100}%` }} />
          </div>
          <span className="text-[13px] font-bold text-muted tabular-nums">
            {idx + 1} из {path.length}
          </span>
          {step === "hello" && (
            <button type="button" onClick={toFallback} className="text-[13px] font-bold text-muted">
              Пропустить
            </button>
          )}
        </header>
        <section key={step} className="stagger flex flex-1 flex-col px-5 pb-6">
          {body}
        </section>
        <div className="sticky bottom-0 z-10 bg-[linear-gradient(to_bottom,transparent,var(--color-bg)_28%)] px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+16px)]">{cta}</div>
      </div>
    </div>
  );
}
