"use client";

import { BookOpen, ChevronLeft, ShieldCheck } from "lucide-react";
import { useRef, useState } from "react";
import type { StroopSummary } from "@/lib/brainTests";
import { HELP_LINES } from "@/lib/crisis";
import { CARDS } from "@/lib/library";
import { cardHref } from "@/lib/libraryLinks";
import { STRUGGLES, TREE_NAME_MAX, blockerFor, completeOnboarding, startPlan, type StartGoal, type Struggle } from "@/lib/start";
import { tap } from "@/lib/haptics";
import { DawnScene, Oskin } from "./brand/Oskin";
import { LeafCheck, LeafOutline, LeafProgress } from "./onboarding/Leaves";
import { WarmUp } from "./onboarding/WarmUp";
import { btnPrimary } from "./ui/controls";

type Step = "hello" | "warmup" | "struggle" | "plan" | "consent";
const ORDER: Step[] = ["hello", "warmup", "struggle", "plan", "consent"];
const MODES: { value: StartGoal; label: string }[] = [
  { value: "daily", label: "Учусь" },
  { value: "work", label: "Работаю" },
];
const PLAN_LINE: Record<Struggle, string> = {
  sleep: "Три маленьких шага для сна получше.",
  focus: "Три маленьких шага для фокуса.",
  stress: "Три маленьких шага, чтобы стало спокойнее.",
  routine: "Три маленьких шага к ровному дню.",
  procrastination: "Три маленьких шага, чтобы начинать легче.",
};
/** Primary action with the brand lip; a disabled button sits flat (no lip). */
const primaryCls = (disabled = false) => `${btnPrimary} ${disabled ? "" : "btn-lip"} w-full rounded-[18px]`;
const primary = primaryCls();
/** Fixed dark ink for text on light brand fills (steppe / apricot-soft stay light in dark mode). */
const onFill = "text-night";

/**
 * First experience: hello → optional 20-second warm-up → one question → instant starter plan → safety & consent.
 * Nothing is written until consent; then profile, answers and the warm-up score are saved in one transaction.
 */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>("hello");
  const [warm, setWarm] = useState<StroopSummary | null>(null);
  const [struggle, setStruggle] = useState<Struggle | null>(null);
  const [goal, setGoal] = useState<StartGoal>("daily");
  const [treeName, setTreeName] = useState("");
  const [about, setAbout] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const finishing = useRef(false);

  const idx = ORDER.indexOf(step);
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo?.(0, 0);
  };

  async function finish() {
    if (!consent || !struggle || finishing.current) return;
    finishing.current = true;
    setSaving(true);
    setError(false);
    try {
      await completeOnboarding({ goal, blocker: blockerFor(struggle), struggle, score: warm?.score ?? null, treeName }, consent);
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
          go("struggle");
        }}
        onSkip={() => go("struggle")}
      />
    );
  }

  const plan = struggle ? startPlan({ goal, blocker: blockerFor(struggle), struggle }) : [];

  return (
    <div className="min-h-dvh bg-bg">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="flex min-h-11 items-center justify-between">
          {idx > 0 ? (
            <button
              type="button"
              onClick={() => go(ORDER[idx - 1] === "warmup" ? "hello" : ORDER[idx - 1]!)}
              className="pressable -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-3 font-semibold text-link hover:bg-soft"
            >
              <ChevronLeft aria-hidden size={20} /> Назад
            </button>
          ) : (
            <p className="font-display text-[17px] font-bold text-ink">
              Focus<span className="text-leaf-deep dark:text-leaf">AI</span>
            </p>
          )}
          <span className="sr-only">
            Шаг {idx + 1} из {ORDER.length}
          </span>
          <LeafProgress total={ORDER.length} current={idx} />
        </div>

        <section key={step} className="stagger mt-4 flex flex-1 flex-col">
          {step === "hello" && (
            <>
              {/* Scene fills the free height (svg slices from the bottom), so there is no empty band. */}
              <div className="-mx-5 -mt-2 relative min-h-[300px] flex-[6_1_0%] overflow-hidden">
                <DawnScene stage={0} mood="happy" prop="wave" animated height={320} heroScale={1.3} className="absolute inset-x-0 bottom-0 h-full w-full" title="Өскін — семечко на холме на рассвете" />
              </div>
              <h1 className="title mt-5 text-center text-[34px] text-balance">Привет! Я Өскін</h1>
              <p className="mx-auto mt-3 max-w-[20rem] text-center text-[18px] leading-snug text-ink">
                Росток, который растёт, когда ты заботишься о себе. Минута в день.
              </p>
              {about && (
                <ul className={`mt-6 space-y-3 rounded-[24px] bg-steppe p-5 ${onFill}`}>
                  {[
                    ["Минутка", "отметить сон, кофе и настроение"],
                    ["Тихий заход", "спокойная сессия фокуса"],
                    ["Открытия", "через 7 дней: что связано с твоим днём"],
                    ["Сад", "Өскін растёт вместе с тобой"],
                  ].map(([a, b]) => (
                    <li key={a} className="flex items-baseline gap-3">
                      <span className="w-28 shrink-0 text-[15px] font-semibold">{a}</span>
                      <span className="text-[15px]">{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="min-h-6 flex-1" />
              <button type="button" className={`${primary} mt-6`} onClick={() => go("warmup")}>
                Начнём
              </button>
              {!about ? (
                <button type="button" onClick={() => setAbout(true)} className="mt-3 min-h-11 text-[15px] font-semibold text-link">
                  Что умеет приложение?
                </button>
              ) : (
                <p className="mt-3 text-center text-[13px] text-muted">Без регистрации. Всё остаётся на твоём телефоне.</p>
              )}
            </>
          )}

          {step === "struggle" && (
            <>
              <p className="text-[13px] font-semibold tracking-[0.06em] text-leaf-deep uppercase dark:text-leaf">Один вопрос</p>
              <h1 className="title mt-2 text-[30px] text-balance">Что сейчас мешает больше всего?</h1>
              <p className="mt-3 text-[17px] text-muted">Выбери главное. Ответ можно поменять в любой момент.</p>
              <div className="mt-7 flex flex-wrap gap-3" role="group" aria-label="Что сейчас мешает больше всего?">
                {STRUGGLES.map((o) => {
                  const on = o.value === struggle;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setStruggle(o.value);
                        tap("light");
                      }}
                      className={`pressable inline-flex min-h-[56px] items-center gap-2.5 rounded-full border-2 py-2 pr-5 pl-4 text-[18px] font-semibold transition-colors ${
                        on ? "border-leaf-deep bg-leaf-deep text-white" : "border-line bg-surface text-ink active:bg-pressed"
                      }`}
                    >
                      {on ? <LeafCheck /> : <LeafOutline />}
                      {o.label}
                    </button>
                  );
                })}
              </div>

              <p id="mode-label" className="mt-8 text-[15px] font-semibold text-ink">
                Ты сейчас больше…
              </p>
              <div className="mt-2 inline-flex self-start rounded-full bg-soft p-1" role="group" aria-labelledby="mode-label">
                {MODES.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    aria-pressed={goal === m.value}
                    onClick={() => setGoal(m.value)}
                    className={`min-h-11 rounded-full px-5 text-[15px] font-semibold transition-colors ${goal === m.value ? "bg-surface text-ink" : "text-muted"}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="min-h-6 flex-1" />
              <button type="button" className={`${primaryCls(!struggle)} mt-8`} disabled={!struggle} onClick={() => go("plan")}>
                Показать мой план
              </button>
            </>
          )}

          {step === "plan" && struggle && (
            <>
              <div className="-mx-5 flex items-end gap-2 rounded-b-[32px] bg-steppe px-5 pt-2" role="status">
                <Oskin stage={0} mood="happy" prop="arms-up" animated size={112} className="-mb-1 shrink-0" />
                <div className={`pb-5 ${onFill}`}>
                  <p className="text-[13px] font-semibold tracking-[0.06em] text-leaf-deep uppercase">План готов</p>
                  <h1 className="mt-1 font-display text-[24px] leading-tight font-bold text-balance">Твоя неделя старта</h1>
                  <p className="mt-1 text-[15px]">{PLAN_LINE[struggle]}</p>
                </div>
              </div>

              <p className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="rounded-full bg-soft px-3 py-1 font-semibold text-link">общий совет</span>
                Из Полки знаний, это не ответ AI.
              </p>

              <ol className="mt-4 space-y-3">
                {plan.map((p, i) => {
                  const sources = p.card ? CARDS.find((c) => c.id === p.card)?.sources.map((s) => s.name) : undefined;
                  return (
                    <li key={p.title} className="flex gap-3.5 rounded-[24px] bg-surface p-4">
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[50%_50%_50%_8px] bg-steppe font-display text-[17px] font-bold text-leaf-deep">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] leading-snug font-semibold text-ink">{p.title}</span>
                        <span className="mt-1 block text-[15px] text-muted">{p.text}</span>
                        {sources && <span className="mt-1.5 block text-[13px] text-muted">Источник: {sources.join(" · ")}</span>}
                        {p.card && (
                          <a href={cardHref(p.card)} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-link">
                            <BookOpen aria-hidden size={16} /> Почему так
                            <span className="sr-only"> (откроется в новой вкладке)</span>
                          </a>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>

              {warm ? (
                <div className="mt-4 flex items-center gap-4 rounded-[24px] bg-soft p-4">
                  <span className="font-display text-[44px] leading-none font-black text-link tabular-nums">{warm.score}</span>
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold text-ink">Твоя точка отсчёта</span>
                    <span className="block text-[13px] text-muted">
                      «Цвет и слово»: точность {Math.round(warm.accuracy * 100)}%, {warm.medianRt} мс. Одна попытка — примерная оценка, шкала наша. Сравнивай себя с собой.
                    </span>
                  </span>
                </div>
              ) : (
                <p className="mt-4 px-1 text-[13px] text-muted">Точку отсчёта поставим позже: разминка «Цвет и слово» доступна в любой день.</p>
              )}

              <div className="min-h-4 flex-1" />
              <div className="sticky bottom-0 -mx-5 mt-6 bg-bg px-5 pt-3 pb-1">
                <button type="button" className={primary} onClick={() => go("consent")}>
                  Далее
                </button>
              </div>
            </>
          )}

          {step === "consent" && (
            <>
              <span className="grid size-16 place-items-center rounded-full bg-steppe text-leaf-deep">
                <ShieldCheck aria-hidden size={32} />
              </span>
              <h1 className="title mt-5 text-[30px] text-balance">Твои данные — только у тебя</h1>
              <p className="mt-3 text-[17px] text-ink">Всё хранится на этом телефоне: без аккаунтов и сервера. Выгрузить или удалить можно в настройках.</p>

              <div className={`mt-6 rounded-[24px] bg-apricot-soft p-5 ${onFill}`}>
                <p className="text-[15px] font-bold">Не является медицинской консультацией</p>
                <p className="mt-2 text-[15px]">Өскін помогает замечать связи, но не ставит диагнозов. Если станет тяжело, поговорить можно бесплатно:</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {HELP_LINES.map((l) => (
                    <a
                      key={l.phone}
                      href={`tel:${l.phone}`}
                      className="inline-flex min-h-11 min-w-16 items-center justify-center rounded-full bg-white px-4 font-display text-[20px] font-bold text-[#2F4FB0]"
                      aria-label={`${l.phone}, ${l.label}`}
                    >
                      {l.phone}
                    </a>
                  ))}
                  <span className="text-[15px]">или психолог твоего вуза</span>
                </p>
              </div>

              <label htmlFor="tree-name" className="mt-6 block px-1 text-[15px] font-semibold text-ink">
                Как назовём твой росток? <span className="font-normal text-muted">(необязательно)</span>
              </label>
              <input
                id="tree-name"
                value={treeName}
                maxLength={TREE_NAME_MAX}
                onChange={(e) => setTreeName(e.target.value)}
                placeholder="Өскін"
                className="mt-2 min-h-[52px] w-full rounded-[18px] border-2 border-line bg-surface px-4 text-[17px] text-ink placeholder:text-muted focus:border-leaf-deep"
              />

              <label className="mt-5 flex min-h-11 cursor-pointer items-start gap-3 rounded-[24px] border-2 border-line bg-surface p-4 has-[:checked]:border-leaf-deep">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[#2F7D4F]" />
                <span className="text-[15px] text-ink">Я согласен(на) хранить свои ответы на этом устройстве для личной статистики</span>
              </label>
              <a href="/privacy/" target="_blank" rel="noopener" className="mt-2 inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-link underline underline-offset-4">
                Политика конфиденциальности
              </a>
              <p className="mt-1 text-[13px] text-muted">До согласия мы ничего не сохраняем: если закрыть страницу, ответы придётся выбрать заново.</p>
              {error && (
                <p role="alert" className="mt-3 text-sm font-medium text-ink">
                  Не удалось сохранить. Попробуй ещё раз.
                </p>
              )}
              <div className="min-h-4 flex-1" />
              <button
                type="button"
                className={`${primaryCls(!consent || saving)} mt-6`}
                disabled={!consent || saving}
                onClick={finish}
                aria-describedby={!consent ? "consent-hint" : undefined}
              >
                Начать
              </button>
              {!consent && (
                <p id="consent-hint" className="mt-3 text-center text-sm text-muted">
                  Чтобы начать, отметь согласие
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
