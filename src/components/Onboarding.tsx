"use client";

import { BookOpen, Check, ChevronLeft, ShieldCheck, Sparkles, Sprout, Sun, Timer } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { StroopSummary } from "@/lib/brainTests";
import { HELP_LINES } from "@/lib/crisis";
import { CARDS } from "@/lib/library";
import { cardHref } from "@/lib/libraryLinks";
import { STRUGGLES, TREE_NAME_MAX, blockerFor, completeOnboarding, startPlan, type StartGoal, type Struggle } from "@/lib/start";
import { tap } from "@/lib/haptics";
import { DawnScene, Oskin } from "./brand/Oskin";
import { AnswerChip, Badge, Button, Card, FeatureCard, LeafProgress, List, Row, Segmented, Stat, TextField, buttonClass } from "./ui/kit";
import { WarmUp } from "./onboarding/WarmUp";

type Step = "hello" | "warmup" | "struggle" | "plan" | "consent";
/** Progress leaves: the warm-up is optional and is not a step. */
const PROGRESS: Step[] = ["hello", "struggle", "plan", "consent"];
const BACK: Partial<Record<Step, Step>> = { struggle: "hello", plan: "struggle", consent: "plan" };
const MODES = [
  { value: "daily", label: "Учусь" },
  { value: "work", label: "Работаю" },
] as const satisfies readonly { value: StartGoal; label: string }[];
const PLAN_LINE: Record<Struggle, string> = {
  sleep: "Три маленьких шага для сна получше.",
  focus: "Три маленьких шага для фокуса.",
  stress: "Три маленьких шага, чтобы стало спокойнее.",
  routine: "Три маленьких шага к ровному дню.",
  procrastination: "Три маленьких шага, чтобы начинать легче.",
};
const ABOUT = [
  { icon: Sun, title: "Минутка", text: "Отметить сон, кофе и настроение", tint: "bg-s-rest-tint text-s-rest-ink" },
  { icon: Timer, title: "Тихий заход", text: "Спокойная сессия фокуса", tint: "bg-s-work-tint text-s-work-ink" },
  { icon: Sparkles, title: "Открытия", text: "Через 7 дней: что связано с твоим днём", tint: "bg-s-sleep-tint text-s-sleep-ink" },
  { icon: Sprout, title: "Сад", text: "Өскін растёт вместе с тобой", tint: "bg-s-activity-tint text-s-activity-ink" },
] as const;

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
  const back = BACK[step];

  let cta: ReactNode;
  if (step === "hello") {
    cta = (
      <>
        <Button full onClick={() => go("warmup")}>
          Начнём
        </Button>
        {!about ? (
          <Button variant="ghost" full className="mt-2" onClick={() => setAbout(true)}>
            Что умеет приложение?
          </Button>
        ) : (
          <p className="mt-2 flex min-h-11 items-center justify-center text-center type-caption text-muted">Без регистрации. Всё остаётся на твоём телефоне.</p>
        )}
      </>
    );
  } else if (step === "struggle") {
    cta = (
      <Button full disabled={!struggle} onClick={() => go("plan")}>
        Показать мой план
      </Button>
    );
  } else if (step === "plan") {
    cta = (
      <Button full onClick={() => go("consent")}>
        Дальше
      </Button>
    );
  } else {
    cta = (
      <>
        <label className="mb-3 flex min-h-12 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="peer sr-only" />
          <span
            aria-hidden
            className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-surface text-white shadow-[inset_0_0_0_1.5px_var(--color-line-strong)] transition-colors peer-checked:bg-leaf-strong peer-checked:shadow-none peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring"
          >
            {consent && <Check size={16} strokeWidth={3} className="animate-pop" />}
          </span>
          <span className="type-caption text-ink">Я согласен(на) хранить ответы на этом устройстве для личной статистики</span>
        </label>
        {error && (
          <p role="alert" className="mb-2 type-caption text-danger">
            Не удалось сохранить. Попробуй ещё раз.
          </p>
        )}
        <Button full disabled={!consent || saving} onClick={finish}>
          Посадить Өскін
        </Button>
      </>
    );
  }

  return (
    <Shell step={step} onBack={back ? () => go(back) : undefined} cta={cta}>
      {step === "hello" && (
        <>
          {/* Scene + greeting sit in the optical centre of the free height, so no dead band above the CTA. */}
          <div className={`flex flex-col ${about ? "" : "flex-1 justify-center pb-6"}`}>
            <div className="-mx-5 mt-6">
              <DawnScene stage={0} mood="happy" prop="wave" height={280} heroScale={1.6} title="Өскін — семечко на холме на рассвете" />
            </div>
            <h1 className="mt-8 text-center type-display text-ink">Привет! Я Өскін</h1>
            <p className="mx-auto mt-3 max-w-[20rem] text-center type-body text-ink-2">Росток, который растёт, когда ты заботишься о себе. Минута в день.</p>
          </div>
          {about && (
            <List className="mt-8" aria-label="Что умеет приложение">
              {ABOUT.map((a) => (
                <Row key={a.title} icon={a.icon} iconClass={a.tint} title={a.title} subtitle={a.text} />
              ))}
            </List>
          )}
        </>
      )}

      {step === "struggle" && (
        <>
          <h1 className="mt-4 type-display text-ink">Что сейчас мешает больше всего?</h1>
          <p className="mt-3 type-caption text-muted">Выбери главное. Поменять можно в любой момент.</p>
          <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Что сейчас мешает больше всего?">
            {STRUGGLES.map((o) => (
              <AnswerChip key={o.value} selected={o.value === struggle} onClick={() => setStruggle(o.value)}>
                {o.label}
              </AnswerChip>
            ))}
          </div>
          <p aria-hidden className="mt-8 mb-2 type-label text-ink-2">
            Ты сейчас больше…
          </p>
          <Segmented label="Ты сейчас больше…" options={MODES} value={goal === "work" ? "work" : "daily"} onChange={setGoal} className="max-w-[280px]" />
        </>
      )}

      {step === "plan" && struggle && (
        <>
          <FeatureCard tone="steppe" className="mt-4 pb-0" aria-labelledby="plan-title">
            <p className="type-label-caps text-leaf-deep" role="status">
              План готов
            </p>
            <h1 id="plan-title" className="mt-2 type-display text-ink">
              Твоя неделя старта
            </h1>
            <div className="flex items-end gap-3">
              <p className="min-w-0 flex-1 pt-2 pb-6 type-caption text-ink-2">{PLAN_LINE[struggle]}</p>
              <Oskin stage={1} mood="happy" size={112} className="-mb-1 shrink-0" />
            </div>
          </FeatureCard>

          <p className="mt-4 flex flex-wrap items-center gap-2 type-caption text-muted">
            <Badge>общий совет</Badge>
            Из Полки знаний, не ответ AI
          </p>

          <List className="mt-3 [&>li+li]:before:left-[60px]" aria-label="План на неделю">
            {plan.map((p, i) => {
              const sources = p.card ? CARDS.find((c) => c.id === p.card)?.sources.map((s) => s.name) : undefined;
              return (
                <li key={p.title} className="flex gap-3 px-4 pt-4 pb-2">
                  <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-steppe text-[15px] leading-5 font-semibold text-leaf-deep">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block type-body-strong text-ink">{p.title}</span>
                    <span className="mt-1 block type-caption text-ink-2">{p.text}</span>
                    {sources && <span className="mt-1 block type-caption text-muted">Источник: {sources.join(" · ")}</span>}
                    {p.card ? (
                      <a href={cardHref(p.card)} target="_blank" rel="noopener" className={`${buttonClass("ghost")} -ml-3`}>
                        <BookOpen aria-hidden /> Почему так
                        <span className="sr-only"> (откроется в новой вкладке)</span>
                      </a>
                    ) : (
                      <span aria-hidden className="block h-2" />
                    )}
                  </span>
                </li>
              );
            })}
          </List>

          {warm ? (
            <Card className="mt-4 flex items-center gap-4">
              <Stat value={warm.score} />
              <span className="min-w-0">
                <span className="block type-body-strong text-ink">Твоя точка отсчёта</span>
                <span className="mt-1 block type-caption text-muted">
                  «Цвет и слово»: точность {Math.round(warm.accuracy * 100)}%, {warm.medianRt} мс. Одна попытка — примерная оценка, шкала наша. Сравнивай себя с собой.
                </span>
              </span>
            </Card>
          ) : (
            <p className="mt-4 px-1 type-caption text-muted">Точку отсчёта поставим позже: разминка «Цвет и слово» доступна в любой день.</p>
          )}
        </>
      )}

      {step === "consent" && (
        <>
          <span className="mt-4 grid size-14 place-items-center rounded-field bg-steppe text-leaf-deep">
            <ShieldCheck aria-hidden size={28} strokeWidth={2} />
          </span>
          <h1 className="mt-4 type-display text-ink">Твои данные — только у тебя</h1>
          <p className="mt-3 type-body text-ink-2">Всё хранится на этом телефоне: без аккаунтов и сервера. Выгрузить или удалить можно в настройках.</p>

          <TextField
            className="mt-6"
            id="tree-name"
            label="Как назовём твой росток? (необязательно)"
            value={treeName}
            maxLength={TREE_NAME_MAX}
            onChange={(e) => setTreeName(e.target.value)}
            placeholder="Өскін"
          />

          <Card className="mt-6">
            <p className="text-[17px] leading-[22px] font-bold text-ink">Не является медицинской консультацией</p>
            <p className="mt-2 type-caption text-ink-2">Өскін помогает замечать связи, но не ставит диагнозов. Если станет тяжело, поговорить можно бесплатно:</p>
            <p className="mt-3 flex flex-wrap items-center gap-2">
              {HELP_LINES.map((l) => (
                <a
                  key={l.phone}
                  href={`tel:${l.phone}`}
                  className="inline-flex h-11 min-w-16 items-center justify-center rounded-full bg-apricot-soft px-5 type-body-strong text-apricot-ink"
                  aria-label={`${l.phone}, ${l.label}`}
                >
                  {l.phone}
                </a>
              ))}
              <span className="type-caption text-ink-2">или психолог твоего вуза</span>
            </p>
          </Card>

          <a href="/privacy/" target="_blank" rel="noopener" className={`${buttonClass("ghost")} mt-2 -ml-3 self-start`}>
            Политика конфиденциальности
            <span className="sr-only"> (откроется в новой вкладке)</span>
          </a>
          <p className="mt-1 type-caption text-muted">До согласия мы ничего не сохраняем: если закрыть страницу, ответы придётся выбрать заново.</p>
        </>
      )}
    </Shell>
  );
}

/** Onboarding frame: 56 px header (back or logo + 4 progress leaves), content, sticky CTA zone. */
function Shell({ step, onBack, cta, children }: { step: Step; onBack?: () => void; cta: ReactNode; children: ReactNode }) {
  const idx = PROGRESS.indexOf(step);
  const end = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState(false);
  // Hairline over the CTA zone only while content scrolls under it.
  useEffect(() => {
    const el = end.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setUnder(!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [step]);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
        <header className="box-content flex h-14 shrink-0 items-center justify-between px-5 pt-[env(safe-area-inset-top)]">
          {onBack ? (
            <button type="button" onClick={onBack} className={`${buttonClass("ghost")} -ml-3 gap-1 pl-2`}>
              <ChevronLeft aria-hidden /> Назад
            </button>
          ) : (
            <p className="font-display text-[20px] leading-6 font-bold tracking-[-0.01em] text-ink">
              Focus<span className="text-leaf-deep">AI</span>
            </p>
          )}
          <LeafProgress size="s" total={PROGRESS.length} done={idx} today={idx} label={`Шаг ${idx + 1} из ${PROGRESS.length}`} />
        </header>

        <section key={step} className="stagger flex flex-1 flex-col px-5 pb-6">
          {children}
          <div ref={end} aria-hidden className="h-px" />
        </section>

        <div className={`sticky bottom-0 z-10 bg-bg px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] ${under ? "shadow-[0_-1px_0_var(--color-line)]" : ""}`}>{cta}</div>
      </div>
    </div>
  );
}
