"use client";

import { Minus, Plus } from "lucide-react";
import type { Scale5 } from "@/lib/checkin";
import type { SphereStyle } from "@/lib/spheres";
import { tap } from "@/lib/haptics";

/* Legacy class strings, now drawn from the kit styles (globals.css .btn*). Prefer <Button> from ./kit. */
export const btnPrimary = "btn btn-primary";
export const btnSecondary = "btn btn-secondary";
/** Quiet text-only action (e.g. «Пропустить»). */
export const btnGhost = "btn btn-ghost";
/** Primary button on night (dark) surfaces. */
export const btnNight = "btn btn-primary";
/** Secondary on night surfaces («Пауза»). */
export const btnNightGhost = "btn btn-night";

type Theme = Pick<SphereStyle, "base" | "tint" | "ink">;


function Legend({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <legend className="mb-2 type-label text-ink-2">
      {children}
      {hint && <span className="ml-2 font-normal text-muted">{hint}</span>}
    </legend>
  );
}

/** Radio group rendered as big tappable tiles. */
export function ChoiceField<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  columns = 1,
}: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  columns?: 1 | 2 | 3;
  /** Kept for API compatibility; selection is always the brand leaf ring. */
  theme?: Theme;
}) {
  const cols = columns === 1 ? "grid-cols-1" : columns === 2 ? "grid-cols-2" : "grid-cols-3";
  return (
    <fieldset>
      <Legend>{legend}</Legend>
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <label
              key={o.value}
              className="choice flex min-h-14 items-center justify-center rounded-field px-3 text-center text-[15px] font-semibold"
            >
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => { tap(); onChange(o.value); }} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function YesNoField({
  legend,
  name,
  value,
  onChange,
  theme,
}: {
  legend: string;
  name: string;
  value: boolean;
  onChange: (v: boolean) => void;
  theme?: Theme;
}) {
  return (
    <ChoiceField
      legend={legend}
      name={name}
      columns={2}
      theme={theme}
      value={value ? "yes" : "no"}
      options={[
        { value: "yes", label: "Да" },
        { value: "no", label: "Нет" },
      ]}
      onChange={(v) => onChange(v === "yes")}
    />
  );
}

/** Face glyph: curvature from sad (1) to happy (5). */
function Face({ n }: { n: Scale5 }) {
  const curve = (n - 3) * 5; // -10 … 10
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="11.5" cy="13" r="1.8" fill="currentColor" />
      <circle cx="20.5" cy="13" r="1.8" fill="currentColor" />
      <path d={`M10 ${21 - curve / 4} Q 16 ${21 + curve / 2} 22 ${21 - curve / 4}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Rising bars glyph for non-mood scales. */
function Bars({ n }: { n: Scale5 }) {
  return (
    <svg viewBox="0 0 30 24" width="30" height="24" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={i * 6.2} y={20 - i * 4.5} width="4.4" height={4 + i * 4.5} rx="2" fill="currentColor" opacity={i < n ? 1 : 0.22} />
      ))}
    </svg>
  );
}

/** Leaf-density glyph: more leaves = more of it (brand scale instead of stars). */
const LEAVES: readonly [number, number, number][] = [
  [20, 13, -90],
  [11, 22, -30],
  [29, 22, 30],
  [12, 31, -50],
  [28, 31, 50],
];
function Leaves({ n }: { n: Scale5 }) {
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden>
      <path d="M20 38 V16" style={{ stroke: "var(--color-leaf-strong)" }} strokeWidth="2.2" strokeLinecap="round" />
      {LEAVES.slice(0, n).map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="8" ry="4.2" transform={`rotate(${r} ${x} ${y})`} style={{ fill: n === 5 ? "var(--color-leaf-strong)" : "var(--color-leaf)" }} />
      ))}
      {n === 5 && <circle cx="20" cy="8" r="3.4" style={{ fill: "var(--color-apricot)" }} />}
    </svg>
  );
}

/** 1–5 scale: glyph tiles, the chosen word shown below. */
export function ScaleField({
  legend,
  name,
  value,
  onChange,
  low,
  high,
  glyph = "leaves",
  words,
}: {
  legend: string;
  name: string;
  value: Scale5;
  onChange: (v: Scale5) => void;
  low: string;
  high: string;
  theme?: Theme;
  glyph?: "leaves" | "face" | "bars";
  /** Optional word for each value (index 0 = 1). */
  words?: readonly [string, string, string, string, string];
}) {
  const steps: Scale5[] = [1, 2, 3, 4, 5];
  const word = words?.[value - 1] ?? (value === 1 ? low : value === 5 ? high : "");
  return (
    <fieldset>
      <Legend>{legend}</Legend>
      <div className="grid grid-cols-5 gap-2">
        {steps.map((n) => {
          const on = n === value;
          return (
            <label
              key={n}
              className="choice flex h-16 items-center justify-center rounded-field"
            >
              <input
                type="radio"
                name={name}
                value={n}
                checked={on}
                onChange={() => {
                  tap();
                  onChange(n);
                }}
                className="sr-only"
                aria-label={`${n} из 5${n === 1 ? ` — ${low}` : n === 5 ? ` — ${high}` : ""}`}
              />
              {glyph === "face" ? <Face n={n} /> : glyph === "bars" ? <Bars n={n} /> : <Leaves n={n} />}
            </label>
          );
        })}
      </div>
      <p aria-hidden className="mt-2 text-center type-caption font-semibold text-ink">
        {word}
      </p>
    </fieldset>
  );
}

/** [−] value [+] counter. */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max: number;
  step?: number;
  unit?: string;
  theme?: Theme;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  const shown = String(value).replace(".", ",");
  const btn = "pressable grid size-11 place-items-center rounded-full bg-soft text-accent-text disabled:opacity-40";
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 type-label text-ink-2">{label}</p>
      <div className="flex items-center justify-between rounded-field bg-surface-2 p-2">
        <button type="button" className={btn} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Уменьшить: ${label}`}>
          <Minus aria-hidden size={22} />
        </button>
        <output aria-live="polite" className="stat text-[32px] text-ink">
          {shown}
          {unit && <span className="ml-1.5 font-sans text-[15px] font-semibold tracking-normal text-muted">{unit}</span>}
        </output>
        <button type="button" className={btn} onClick={() => set(value + step)} disabled={value >= max} aria-label={`Увеличить: ${label}`}>
          <Plus aria-hidden size={22} />
        </button>
      </div>
    </div>
  );
}

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, m) => String(m * 5).padStart(2, "0"));
const selectCls =
  "stat h-[52px] min-w-0 flex-1 appearance-none rounded-field bg-surface-2 text-center text-[24px] text-ink focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)]";

/** 24-hour time picker (hours + 5-minute steps), independent of the phone's 12/24 h setting. */
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [h = "00", m = "00"] = value.split(":");
  // Keep an existing off-grid minute (e.g. 23:18) selectable.
  const minutes = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort();
  return (
    <div role="group" aria-label={label}>
      <span className="mb-2 block type-label text-ink-2">{label}</span>
      <div className="flex items-center gap-1">
        <select aria-label={`${label}: часы`} value={h} onChange={(e) => onChange(`${e.target.value}:${m}`)} className={selectCls}>
          {HOURS.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
        <span aria-hidden className="stat text-[24px] text-muted">
          :
        </span>
        <select aria-label={`${label}: минуты`} value={m} onChange={(e) => onChange(`${h}:${e.target.value}`)} className={selectCls}>
          {minutes.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
