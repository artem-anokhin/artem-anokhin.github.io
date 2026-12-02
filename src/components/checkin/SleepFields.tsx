"use client";

import { useId, useState } from "react";
import type { Scale5 } from "@/lib/checkin";
import { tap } from "@/lib/haptics";

/**
 * 24-hour time field for the Минутка (§5.12: one `type="time"` input, 52 px). Until the user
 * touches it, the prefilled time is a suggestion and reads muted, so it never looks «already entered».
 */
export function SleepTimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [touched, setTouched] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block type-label text-ink-2">
        {label}
      </label>
      <input
        id={id}
        type="time"
        step={300}
        required
        value={value}
        onFocus={() => setTouched(true)}
        onChange={(e) => {
          setTouched(true);
          if (e.target.value) onChange(e.target.value);
        }}
        className={`h-[52px] w-full min-w-0 appearance-none rounded-field bg-surface-2 px-4 text-[20px] leading-6 font-semibold tabular-nums focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none ${
          touched ? "text-ink" : "text-muted"
        }`}
      />
    </div>
  );
}

const LEAVES: readonly [number, number, number][] = [
  [20, 13, -90],
  [11, 22, -30],
  [29, 22, 30],
  [12, 31, -50],
  [28, 31, 50],
];

function Leaves({ n }: { n: Scale5 }) {
  return (
    <svg viewBox="0 0 40 40" width="28" height="28" aria-hidden>
      <path d="M20 38 V16" style={{ stroke: "var(--color-leaf-deep)" }} strokeWidth="2.2" strokeLinecap="round" />
      {LEAVES.slice(0, n).map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="8" ry="4.2" transform={`rotate(${r} ${x} ${y})`} style={{ fill: n === 5 ? "var(--color-leaf-strong)" : "var(--color-leaf)" }} />
      ))}
      {n === 5 && <circle cx="20" cy="8" r="3.4" style={{ fill: "var(--color-apricot)" }} />}
    </svg>
  );
}

/** Sleep quality 1–5: leaf-density tiles with a 13px word under each one. */
export function SleepQualityField({ value, onChange, words }: { value: Scale5; onChange: (v: Scale5) => void; words: readonly [string, string, string, string, string] }) {
  const steps: Scale5[] = [1, 2, 3, 4, 5];
  return (
    <fieldset>
      <legend className="mb-2 type-label text-ink-2">Качество сна</legend>
      <div className="grid grid-cols-5 gap-2">
        {steps.map((n) => {
          const on = n === value;
          return (
            <label key={n} className="flex cursor-pointer flex-col items-center gap-1.5">
              <span className="choice relative grid h-16 w-full place-items-center rounded-field">
                <input
                  type="radio"
                  name="sleepq"
                  value={n}
                  checked={on}
                  onChange={() => {
                    tap();
                    onChange(n);
                  }}
                  className="sr-only"
                  aria-label={`${n} из 5 — ${words[n - 1]!.toLowerCase()}`}
                />
                <Leaves n={n} />
              </span>
              <span aria-hidden className={`whitespace-nowrap text-center type-label ${on ? "text-leaf-deep" : "font-normal text-muted"}`}>
                {words[n - 1]}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
