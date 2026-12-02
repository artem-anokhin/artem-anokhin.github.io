"use client";

import { useEffect, useRef, useState } from "react";
import { CrisisCard } from "@/components/CrisisCard";
import Link from "next/link";
import { ChevronDown, ChevronLeft, X } from "lucide-react";
import { ChoiceField, ScaleField, Stepper, TimeField, YesNoField } from "@/components/ui/controls";
import { buttonClass } from "@/components/ui/kit";
import {
  ACTIVITY_OPTIONS,
  FOOD_OPTIONS,
  LIMITS,
  NOTE_MAX,
  REST_OPTIONS,
  SPHERE_KEYS,
  formatHours,
  sleepHours,
  type CheckInData,
  type SphereKey,
} from "@/lib/checkin";
import { hasCrisisWording } from "@/lib/crisis";
import { BED_SLOTS, ENERGY, TENSION, applyPulse, type Pulse } from "@/lib/pulse";
import { TAGS, customText, sphereTags, tagById, tagLabels, tagsFor, type TagSphere } from "@/lib/tags";
import { TagPicker } from "./TagPicker";
import { SleepQualityField, SleepTimeField } from "./SleepFields";
import type { Mode } from "@/lib/settings";

/** Row look per sphere (screen 14): tint square + short title. */
const ROW: Record<SphereKey, { title: string; tint: string }> = {
  sleep: { title: "Сон", tint: "bg-t1" },
  food: { title: "Питание", tint: "bg-t3" },
  caffeine: { title: "Кофеин и вода", tint: "bg-t5" },
  mind: { title: "Состояние", tint: "bg-t4" },
  activity: { title: "Активность", tint: "bg-t2" },
  work: { title: "Учёба", tint: "bg-surface-2" },
  rest: { title: "Отдых", tint: "bg-soft" },
};

const lower = <T extends string>(opts: readonly { value: T; label: string }[], v: T) => opts.find((o) => o.value === v)?.label.toLowerCase() ?? "";

/** Short value on the right of a sphere row. */
function short(key: SphereKey, d: CheckInData): string {
  const tags = (s: TagSphere, base: string) => tagLabels(d, s).slice(0, 2).join(", ") || base;
  switch (key) {
    case "sleep":
      return `~${safeHours(d.sleep.bedtime, d.sleep.wake)} · ${d.sleep.quality}/5`;
    case "food":
      return d.food.breakfast ? "с завтраком" : "без завтрака";
    case "caffeine":
      return `${d.caffeine.cups} чаш. · ${d.caffeine.water} стак.`;
    case "mind":
      return tags("mind", `настроение ${d.mind.mood}/5`);
    case "activity":
      return tags("activity", lower(ACTIVITY_OPTIONS, d.activity.level));
    case "work":
      return `${formatHours(d.work.hours)} · ${d.work.difficulty}/5`;
    case "rest":
      return tags("rest", lower(REST_OPTIONS, d.rest.type));
  }
}

/** Pill segment of 3–4 choices (pulse). */
function Pills<T extends string | number>({ legend, options, value, onChange }: { legend: string; options: readonly { value: T; label: string }[]; value: T | undefined; onChange: (v: T) => void }) {
  return (
    <fieldset className="glass p-4">
      <legend className="float-left mb-2.5 w-full type-body-strong text-ink">{legend}</legend>
      <div className="clear-both grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)} className="choice h-10 rounded-full px-1 text-[13px]">
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Минутка (screens 13–14): 1/2 quick pulse vs yesterday, 2/2 seven optional spheres. Saves the same CheckInData. */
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
  const [phase, setPhase] = useState<"pulse" | "spheres">("pulse");
  const [pulse, setPulse] = useState<Pulse>({});
  const [open, setOpen] = useState<SphereKey | null>(null);
  const [d, setD] = useState<CheckInData>(initial);
  // Spheres the user touched; untouched carried-over values are not real answers for insights.
  const [touched, setTouched] = useState<ReadonlySet<SphereKey> | null>(
    initial.answered === undefined ? null : new Set(initial.answered),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // What the open sphere looked like on entry, so «Пропустить» leaves it as it was.
  const entry = useRef<{ key: SphereKey; value: unknown; had: boolean } | null>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo?.({ top: 0 });
  }, [phase]);

  const touch = (keys: SphereKey[]) =>
    setTouched((prev) => (prev === null || keys.every((k) => prev.has(k)) ? prev : new Set([...prev, ...keys])));

  const patch = <K extends SphereKey>(key: K, value: Partial<CheckInData[K]>) => {
    setD((prev) => ({ ...prev, [key]: { ...(prev[key] as object), ...value } }));
    touch([key]);
  };

  const setPulseValue = (next: Pulse) => {
    setPulse(next);
    const { data, answered } = applyPulse(initial, next);
    setD((prev) => ({
      ...prev,
      mind: { ...prev.mind, mood: data.mind.mood, stress: data.mind.stress },
      sleep: { ...prev.sleep, bedtime: data.sleep.bedtime },
    }));
    touch(answered);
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

  const toggle = (key: SphereKey) => {
    if (open === key) return setOpen(null);
    entry.current = { key, value: d[key], had: touched === null || touched.has(key) };
    setOpen(key);
  };

  const skip = (key: SphereKey) => {
    const e = entry.current;
    if (e && e.key === key) {
      setD((prev) => ({ ...prev, [key]: e.value }));
      if (!e.had) setTouched((prev) => (prev === null || !prev.has(key) ? prev : new Set([...prev].filter((k) => k !== key))));
    }
    setOpen(null);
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

  const theme = { base: "bg-ink", tint: "bg-bg", ink: "text-ink" };
  const isPulse = phase === "pulse";
  const crisis = hasCrisisWording(`${d.note} ${d.activity.note} ${customText(d)}`);

  return (
    <form
      className="flex min-h-dvh flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="mx-auto w-full max-w-[480px] flex-1 px-5 pt-[calc(env(safe-area-inset-top)+12px)]">
        <div className="flex h-12 items-center gap-3">
          {isPulse ? (
            <Link href="/" aria-label="Закрыть" className="grid size-10 shrink-0 place-items-center rounded-full bg-chip text-ink">
              <X aria-hidden size={20} strokeWidth={2} />
            </Link>
          ) : (
            <button type="button" aria-label="Назад" onClick={() => setPhase("pulse")} className="grid size-10 shrink-0 place-items-center rounded-full bg-chip text-ink">
              <ChevronLeft aria-hidden size={22} strokeWidth={2} />
            </button>
          )}
          <div role="progressbar" aria-label="Прогресс Минутки" aria-valuemin={0} aria-valuemax={100} aria-valuenow={isPulse ? 50 : 100} className="h-1.5 flex-1 rounded-full bg-chip">
            <div className="h-1.5 rounded-full bg-ink transition-[width] duration-300" style={{ width: isPulse ? "50%" : "100%" }} />
          </div>
          <span className="text-[13px] font-bold text-muted">{isPulse ? "1/2" : "2/2"}</span>
        </div>

        {isPulse ? (
          <section key="pulse" className="stagger mt-3 space-y-3 pb-6" aria-labelledby="step-title">
            <div>
              <p className="eyebrow">Минутка</p>
              <h2 id="step-title" ref={headingRef} tabIndex={-1} className="mt-1 type-display text-ink focus:outline-none">
                Быстрый пульс
              </h2>
              <p className="mt-1 text-[14px] font-semibold text-muted">Сравни с вчера — так точнее, чем шкала.</p>
            </div>
            <Pills legend="Энергия" options={ENERGY} value={pulse.energy} onChange={(v) => setPulseValue({ ...pulse, energy: v })} />
            <Pills legend="Напряжение" options={TENSION} value={pulse.tension} onChange={(v) => setPulseValue({ ...pulse, tension: v })} />
            <Pills legend="Во сколько лёг?" options={BED_SLOTS} value={pulse.bed} onChange={(v) => setPulseValue({ ...pulse, bed: v })} />
            <div className="glass p-4">{picker("work", "Что было сегодня?", { fold: 6, placeholder: "Своё: например, олимпиада" })}</div>
          </section>
        ) : (
          <section key="spheres" className="stagger mt-3 space-y-3 pb-6" aria-labelledby="step-title">
            <div>
              <h2 id="step-title" ref={headingRef} tabIndex={-1} className="type-display text-ink focus:outline-none">
                7 сфер
              </h2>
              <p className="mt-1 text-[14px] font-semibold text-muted">По желанию. Любую можно пропустить.</p>
            </div>
            <ul className="glass px-4 py-1">
              {SPHERE_KEYS.map((key) => {
                const row = ROW[key];
                const title = key === "work" && mode === "work" ? "Работа" : row.title;
                const answered = touched === null || touched.has(key);
                const expanded = open === key;
                return (
                  <li key={key} className="border-b border-line last:border-b-0">
                    <button type="button" aria-expanded={expanded} onClick={() => toggle(key)} className="flex min-h-14 w-full items-center gap-2.5 py-3 text-left">
                      <span aria-hidden className={`size-[30px] shrink-0 rounded-[10px] ${row.tint}`} />
                      <b className="flex-1 font-extrabold text-ink">{title}</b>
                      <span className="text-[13px] font-bold text-muted">{answered ? short(key, d) : "пропустить"}</span>
                      <ChevronDown aria-hidden size={18} className={`shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`} />
                    </button>
                    {expanded && (
                      <div className="space-y-5 pb-4">
      {key === "sleep" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <SleepTimeField label="Отход ко сну" value={d.sleep.bedtime} onChange={(v) => patch("sleep", { bedtime: v })} />
            <SleepTimeField label="Пробуждение" value={d.sleep.wake} onChange={(v) => patch("sleep", { wake: v })} />
          </div>
          <p className="-mt-4 type-caption text-muted" aria-live="polite">
            Сон: <b className="font-semibold text-ink">{safeHours(d.sleep.bedtime, d.sleep.wake)}</b>
          </p>
          <SleepQualityField value={d.sleep.quality} onChange={(v) => patch("sleep", { quality: v })} words={["Плохо", "Так себе", "Средне", "Хорошо", "Отлично"]} />
        </>
      )}

      {key === "food" && (
        <>
          <YesNoField legend="Был завтрак?" name="breakfast" value={d.food.breakfast} onChange={(v) => patch("food", { breakfast: v })} theme={theme} />
          <ChoiceField legend="Питание за день" name="food" columns={3} value={d.food.regularity} options={FOOD_OPTIONS} onChange={(v) => patch("food", { regularity: v })} theme={theme} />
        </>
      )}

      {key === "caffeine" && (
        <>
          <Stepper label="Кофе и энергетики" unit="чаш." value={d.caffeine.cups} max={LIMITS.cups} theme={theme} onChange={(v) => patch("caffeine", { cups: v, lastAt: v > 0 ? (d.caffeine.lastAt ?? "14:00") : null })} />
          {d.caffeine.cups > 0 && (
            <TimeField label="Когда была последняя?" value={d.caffeine.lastAt ?? "14:00"} onChange={(v) => patch("caffeine", { lastAt: v })} />
          )}
          <Stepper label="Вода" unit="стак." value={d.caffeine.water} max={LIMITS.water} theme={theme} onChange={(v) => patch("caffeine", { water: v })} />
        </>
      )}

      {key === "mind" && (
        <>
          <ScaleField legend="Настроение" name="mood" value={d.mind.mood} onChange={(v) => patch("mind", { mood: v })} low="плохое" high="отличное" theme={theme} words={["Плохое", "Грустно", "Ровное", "Хорошее", "Отличное"]} />
          <ScaleField legend="Уровень стресса" name="stress" value={d.mind.stress} onChange={(v) => patch("mind", { stress: v })} low="спокойно" high="очень сильный" theme={theme} words={["Спокойно", "Немного", "Средний", "Высокий", "Очень сильный"]} />
          {picker("mind", "Какие были чувства?", { fold: 8, placeholder: "Своё: например, гордость" })}
        </>
      )}

      {key === "activity" && (
        <>
          <ChoiceField legend="Сколько движения" name="activity" columns={2} value={d.activity.level} options={ACTIVITY_OPTIONS} onChange={(v) => patch("activity", { level: v })} theme={theme} />
          {picker("activity", "Какое было движение?", { placeholder: "Своё: например, скалолазание" })}
        </>
      )}

      {key === "work" && (
        <>
          <Stepper label={mode === "work" ? "Часы работы" : "Часы учёбы"} unit="ч" step={0.5} value={d.work.hours} max={LIMITS.workHours} theme={theme} onChange={(v) => patch("work", { hours: v })} />
          {picker("work", mode === "work" ? "Чем была занята работа?" : "Чем была занята учёба?", { fold: 8, placeholder: "Своё: например, олимпиада" })}
          <ScaleField legend="Насколько было сложно?" name="difficulty" value={d.work.difficulty} onChange={(v) => patch("work", { difficulty: v })} low="легко" high="очень сложно" theme={theme} words={["Легко", "Спокойно", "Средне", "Сложно", "Очень сложно"]} />
        </>
      )}

      {key === "rest" && (
        <>
          {picker("rest", "Что было из отдыха?", { fold: 12, placeholder: "Своё: например, фанфики" })}
          <ChoiceField legend="Какой это был отдых?" name="rest" columns={2} value={d.rest.type} options={REST_OPTIONS} onChange={(v) => {
              restManual.current = true;
              patch("rest", { type: v });
            }} theme={theme} />
        </>
      )}
                        <button type="button" className={buttonClass("ghost", { full: true })} onClick={() => skip(key)}>
                          Пропустить
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <label className="glass block p-4">
              <span className="mb-2 block type-body-strong text-ink">
                Пара слов о дне <span className="text-[13px] font-semibold text-muted">· необязательно</span>
              </span>
              <textarea
                rows={3}
                maxLength={NOTE_MAX}
                value={d.note}
                onChange={(e) => setD({ ...d, note: e.target.value })}
                placeholder="Хранится только на этом устройстве."
                className="w-full rounded-field bg-surface-2 p-3 type-body text-ink placeholder:text-muted focus:shadow-[inset_0_0_0_2px_var(--color-accent-text)] focus:outline-none"
              />
            </label>
          </section>
        )}

        {crisis && <CrisisCard />}

        {error && (
          <p role="alert" className="mt-3 type-body font-semibold text-danger">
            Не удалось сохранить. Попробуй ещё раз — ответы не потерялись.
          </p>
        )}
      </div>

      <div className="sticky bottom-0 z-10 bg-[linear-gradient(to_bottom,transparent,var(--color-bg)_28%)]">
        <div className="mx-auto grid max-w-[480px] gap-2 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
          {isPulse ? (
            <>
              <button type="button" className={buttonClass("primary", { full: true })} onClick={() => setPhase("spheres")}>
                Дальше: 7 сфер
              </button>
              <button type="submit" disabled={saving} className={buttonClass("secondary", { full: true, size: "compact" })}>
                {saving ? "Сохраняем…" : "Готово, хватит на сегодня"}
              </button>
            </>
          ) : (
            <button type="submit" disabled={saving} className={buttonClass("primary", { full: true })}>
              {saving ? "Сохраняем…" : "Сохранить день · +1 лист"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function safeHours(bed: string, wake: string): string {
  try {
    return formatHours(sleepHours(bed, wake));
  } catch {
    return "—";
  }
}
