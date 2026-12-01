"use client";

import { useEffect, useRef, useState } from "react";
import { CrisisCard } from "@/components/CrisisCard";
import Link from "next/link";
import { ChevronLeft, X } from "lucide-react";
import { ChoiceField, ScaleField, Stepper, TimeField, YesNoField, btnGhost, btnPrimary } from "@/components/ui/controls";
import { OskinHead, type OskinMood } from "@/components/brand/Oskin";
import {
  ACTIVITY_OPTIONS,
  FOOD_OPTIONS,
  LIMITS,
  NOTE_MAX,
  REST_OPTIONS,
  SPHERES,
  SPHERE_KEYS,
  formatHours,
  sleepHours,
  type CheckInData,
  type SphereKey,
} from "@/lib/checkin";
import { hasCrisisWording } from "@/lib/crisis";
import { TAGS, customText, sphereTags, tagById, tagsFor, type TagSphere } from "@/lib/tags";
import { TagPicker } from "./TagPicker";
import { SleepQualityField, SleepTimeField } from "./SleepFields";
import type { Mode } from "@/lib/settings";

const TOTAL = SPHERES.length + 1; // 7 spheres + optional note

/** Өскін reacts to the sphere on screen (never sad or punishing). */
function moodFor(key: SphereKey | null, d: CheckInData): OskinMood {
  switch (key) {
    case "sleep":
      return "sleepy";
    case "caffeine":
      return "surprised";
    case "mind":
      return d.mind.mood >= 4 ? "happy" : d.mind.mood <= 2 ? "tired" : "calm";
    case "activity":
    case "rest":
      return "happy";
    case "work":
      return "focused";
    default:
      return "calm";
  }
}

/** Seven leaves: one per sphere, filled as you go. */
function LeafProgress({ step }: { step: number }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden>
      {SPHERES.map((x, i) => {
        const state = i < step ? "done" : i === step ? "now" : "todo";
        return (
          <svg key={x.key} viewBox="0 0 24 16" width="26" height="18">
            <path
              d="M2 14 C3 6 10 1 22 2 C21 10 14 15 2 14Z"
              fill={state === "done" ? "#4FA36A" : state === "now" ? "#8CC97C" : "none"}
              stroke={state === "todo" ? "#9FC79A" : "#2F7D4F"}
              strokeWidth={state === "todo" ? 1.6 : 1.2}
            />
          </svg>
        );
      })}
    </div>
  );
}

export function CheckInWizard({
  initial,
  mode,
  onSave,
  recent = { mind: [], activity: [], work: [], rest: [] },
}: {
  initial: CheckInData;
  mode: Mode;
  recent?: Record<TagSphere, string[]>;
  onSave: (data: CheckInData) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<CheckInData>(initial);
  // Spheres the user touched; untouched carried-over values are not real answers for insights.
  const [touched, setTouched] = useState<ReadonlySet<SphereKey> | null>(
    initial.answered === undefined ? null : new Set(initial.answered),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // What the current sphere looked like on entry, so «Пропустить» leaves it unanswered.
  const entry = useRef<{ key: SphereKey; value: unknown; had: boolean } | null>({
    key: "sleep",
    value: initial.sleep,
    had: initial.answered === undefined || initial.answered.includes("sleep"),
  });
  const firstRender = useRef(true);

  // Move focus to the new sphere title so keyboard and screen-reader users follow the step.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo?.({ top: 0 });
  }, [step]);

  const patch = <K extends SphereKey>(key: K, value: Partial<CheckInData[K]>) => {
    setD((prev) => ({ ...prev, [key]: { ...(prev[key] as object), ...value } }));
    setTouched((prev) => (prev === null || prev.has(key) ? prev : new Set(prev).add(key)));
  };

  // The rest type follows chosen chips until the user picks it by hand (carried-over values don't count).
  const restManual = useRef(Array.isArray(initial.answered) ? initial.answered.includes("rest") : false);
  const picker = (sphere: TagSphere, legend: string, extra?: { fold?: number; placeholder?: string }) => {
    const { kinds, custom } = sphereTags(d, sphere);
    return (
      <TagPicker
        legend={legend}
        tags={sphere === "work" ? [...tagsFor("work", mode), ...TAGS.work.filter((t) => t.mode && t.mode !== mode && kinds.includes(t.id))] : TAGS[sphere]}
        kinds={kinds}
        custom={custom}
        recent={recent[sphere]}
        activeClass={theme.base}
        {...extra}
        onChange={(next) => {
          const v = { kinds: next.kinds.length ? next.kinds : undefined, custom: next.custom.length ? next.custom : undefined };
          if (sphere === "rest") {
            // A chosen rest activity implies the rest type when it is still «Не было».
            const first = next.kinds.map((id) => tagById("rest", id)?.rest).find(Boolean);
            const auto = !restManual.current || d.rest.type === "none";
            patch("rest", { ...v, ...(auto && (first || next.custom.length) ? { type: first ?? "hobby" } : {}) });
          } else patch(sphere, v);
        }}
      />
    );
  };

  const isNote = step === SPHERES.length;
  const title = isNote ? "Заметка" : step === 5 ? (mode === "work" ? "Работа" : "Учёба") : (SPHERES[step]?.title ?? "");
  const progress = Math.round(((step + 1) / TOTAL) * 100);

  const go = (n: number) => {
    const key = SPHERES[n]?.key;
    entry.current = key ? { key, value: d[key], had: touched === null || touched.has(key) } : null;
    setStep(n);
  };

  const skip = () => {
    const e = entry.current;
    if (e && SPHERES[step]?.key === e.key) {
      setD((prev) => ({ ...prev, [e.key]: e.value }));
      if (!e.had) setTouched((prev) => (prev === null || !prev.has(e.key) ? prev : new Set([...prev].filter((k) => k !== e.key))));
    }
    go(step + 1);
  };

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await onSave({ ...d, answered: touched === null ? undefined : SPHERE_KEYS.filter((k) => touched.has(k)) });
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  const sphereKey = isNote ? null : SPHERES[step]!.key;
  // Chips and tiles use the brand leaf for «chosen», not sphere colours.
  const theme = { base: "bg-leaf-deep", tint: "bg-bg", ink: "text-ink" };
  const question = isNote ? "Пара слов о дне?" : QUESTIONS[sphereKey!];

  return (
    <form
      className="flex min-h-dvh flex-col bg-bg"
      onSubmit={(e) => {
        e.preventDefault();
        if (isNote) void save();
        else go(step + 1);
      }}
    >
      <div className="mx-auto w-full max-w-xl flex-1 px-4 pt-[calc(8px+env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button type="button" aria-label="Назад" onClick={() => go(step - 1)} className="pressable grid size-11 shrink-0 place-items-center rounded-full text-link">
              <ChevronLeft aria-hidden size={24} />
            </button>
          ) : (
            <span className="size-11 shrink-0" aria-hidden />
          )}
          <div role="progressbar" aria-label="Прогресс Минутки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="flex flex-1">
            <LeafProgress step={step} />
          </div>
          <Link href="/" aria-label="Закрыть Минутку" className="pressable grid size-11 shrink-0 place-items-center rounded-full text-muted">
            <X aria-hidden size={22} />
          </Link>
        </div>

        <section key={step} className="stagger mt-4 space-y-6 pb-6" aria-labelledby="sphere-title">
          <div className="flex flex-col items-center text-center">
            <OskinHead mood={moodFor(sphereKey, d)} size={76} />
            <p className="mt-3 text-[12px] font-semibold tracking-[0.07em] text-leaf-deep uppercase">
              {isNote ? "Последний шаг" : `${title} · ${step + 1} из ${SPHERES.length}`}
            </p>
            <h2 id="sphere-title" ref={headingRef} tabIndex={-1} className="mt-1 font-display text-[24px] leading-tight font-bold text-ink focus:outline-none">
              {question}
            </h2>
          </div>

          {step === 0 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <SleepTimeField label="Отход ко сну" value={d.sleep.bedtime} onChange={(v) => patch("sleep", { bedtime: v })} />
                <SleepTimeField label="Пробуждение" value={d.sleep.wake} onChange={(v) => patch("sleep", { wake: v })} />
              </div>
              <p className="-mt-3 text-[15px] text-muted" aria-live="polite">
                Сон: <b>{safeHours(d.sleep.bedtime, d.sleep.wake)}</b>
              </p>
              <SleepQualityField value={d.sleep.quality} onChange={(v) => patch("sleep", { quality: v })} words={["Плохо", "Так себе", "Средне", "Хорошо", "Отлично"]} />
            </>
          )}

          {step === 1 && (
            <>
              <YesNoField legend="Был завтрак?" name="breakfast" value={d.food.breakfast} onChange={(v) => patch("food", { breakfast: v })} theme={theme} />
              <ChoiceField legend="Питание за день" name="food" columns={3} value={d.food.regularity} options={FOOD_OPTIONS} onChange={(v) => patch("food", { regularity: v })} theme={theme} />
            </>
          )}

          {step === 2 && (
            <>
              <Stepper label="Кофе и энергетики" unit="чаш." value={d.caffeine.cups} max={LIMITS.cups} theme={theme} onChange={(v) => patch("caffeine", { cups: v, lastAt: v > 0 ? (d.caffeine.lastAt ?? "14:00") : null })} />
              {d.caffeine.cups > 0 && (
                <TimeField label="Когда была последняя?" value={d.caffeine.lastAt ?? "14:00"} onChange={(v) => patch("caffeine", { lastAt: v })} />
              )}
              <Stepper label="Вода" unit="стак." value={d.caffeine.water} max={LIMITS.water} theme={theme} onChange={(v) => patch("caffeine", { water: v })} />
            </>
          )}

          {step === 3 && (
            <>
              <ScaleField legend="Настроение" name="mood" value={d.mind.mood} onChange={(v) => patch("mind", { mood: v })} low="плохое" high="отличное" theme={theme} words={["Плохое", "Грустно", "Ровное", "Хорошее", "Отличное"]} />
              <ScaleField legend="Уровень стресса" name="stress" value={d.mind.stress} onChange={(v) => patch("mind", { stress: v })} low="спокойно" high="очень сильный" theme={theme} words={["Спокойно", "Немного", "Средний", "Высокий", "Очень сильный"]} />
              {picker("mind", "Какие были чувства?", { fold: 8, placeholder: "Своё: например, гордость" })}
            </>
          )}

          {step === 4 && (
            <>
              <ChoiceField legend="Сколько движения" name="activity" columns={2} value={d.activity.level} options={ACTIVITY_OPTIONS} onChange={(v) => patch("activity", { level: v })} theme={theme} />
              {picker("activity", "Какое было движение?", { placeholder: "Своё: например, скалолазание" })}
            </>
          )}

          {step === 5 && (
            <>
              <Stepper label={mode === "work" ? "Часы работы" : "Часы учёбы"} unit="ч" step={0.5} value={d.work.hours} max={LIMITS.workHours} theme={theme} onChange={(v) => patch("work", { hours: v })} />
              {picker("work", mode === "work" ? "Чем была занята работа?" : "Чем была занята учёба?", { fold: 8, placeholder: "Своё: например, олимпиада" })}
              <ScaleField legend="Насколько было сложно?" name="difficulty" value={d.work.difficulty} onChange={(v) => patch("work", { difficulty: v })} low="легко" high="очень сложно" theme={theme} words={["Легко", "Спокойно", "Средне", "Сложно", "Очень сложно"]} />
            </>
          )}

          {step === 6 && (
            <>
              {picker("rest", "Что было из отдыха?", { fold: 12, placeholder: "Своё: например, фанфики" })}
              <ChoiceField legend="Какой это был отдых?" name="rest" columns={2} value={d.rest.type} options={REST_OPTIONS} onChange={(v) => {
                  restManual.current = true;
                  patch("rest", { type: v });
                }} theme={theme} />
            </>
          )}

          {isNote && (
            <>
              <label className="block">
                <span className="mb-2 block text-[15px] font-semibold text-ink">
                  Для себя <span className="font-normal text-muted">необязательно</span>
                </span>
                <textarea
                  rows={5}
                  maxLength={NOTE_MAX}
                  value={d.note}
                  onChange={(e) => setD({ ...d, note: e.target.value })}
                  placeholder="Что получилось, что мешало… Заметка хранится только на этом устройстве."
                  className="w-full rounded-[12px] bg-surface p-4 text-ink ring-1 ring-line ring-inset placeholder:text-muted"
                />
              </label>
              {hasCrisisWording(`${d.note} ${d.activity.note} ${customText(d)}`) && <CrisisCard />}
            </>
          )}

          {!isNote && hasCrisisWording(customText(d)) && <CrisisCard />}

          {error && (
            <p role="alert" className="font-medium text-ink">
              Не удалось сохранить. Попробуй ещё раз — ответы не потерялись.
            </p>
          )}
        </section>
      </div>

      <div className="sticky bottom-0 bg-bg/95">
        <div className="mx-auto grid max-w-xl grid-cols-[1fr_1.4fr] gap-3 px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {isNote ? (
            <button type="submit" disabled={saving} className={`${btnPrimary} col-span-2 disabled:opacity-60`}>
              {saving ? "Сохраняем…" : "Сохранить"}
            </button>
          ) : (
            <>
              <button type="button" className={btnGhost} onClick={skip}>
                Пропустить
              </button>
              <button type="submit" className={btnPrimary}>
                Дальше
              </button>
            </>
          )}
        </div>
      </div>
    </form>
  );
}

const QUESTIONS: Record<SphereKey, string> = {
  sleep: "Как спалось?",
  food: "Как сегодня с едой?",
  caffeine: "Кофе, энергетики и вода",
  mind: "Как ты сегодня?",
  activity: "Сколько было движения?",
  work: "Сколько и насколько тяжело?",
  rest: "Что было для души?",
};


function safeHours(bed: string, wake: string): string {
  try {
    return formatHours(sleepHours(bed, wake));
  } catch {
    return "—";
  }
}
