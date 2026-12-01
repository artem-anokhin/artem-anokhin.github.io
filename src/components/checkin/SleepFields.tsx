"use client";

import { useState } from "react";
import type { Scale5 } from "@/lib/checkin";
import { tap } from "@/lib/haptics";

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, m) => String(m * 5).padStart(2, "0"));

/**
 * 24-hour time picker for the Минутка. Until the user touches it, the prefilled time is a
 * suggestion and reads as a placeholder (ink/30), so it never looks «already entered».
 */
export function SleepTimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [touched, setTouched] = useState(false);
  const [h = "00", m = "00"] = value.split(":");
  const minutes = MINUTES.includes(m) ? MINUTES : [...MINUTES, m].sort();
  const set = (v: string) => {
    setTouched(true);
    onChange(v);
  };
  const cls = `stat h-14 min-w-0 flex-1 appearance-none rounded-2xl bg-surface text-center text-[24px] ring-1 ring-line ring-inset focus-visible:outline-3 focus-visible:outline-accent ${
    touched ? "text-ink" : "text-ink/30"
  }`;
  return (
    <div role="group" aria-label={label}>
      <span className="mb-2.5 block text-[15px] font-semibold text-ink">{label}</span>
      <div className="flex items-center gap-1">
        <select aria-label={`${label}: часы`} value={h} onChange={(e) => set(`${e.target.value}:${m}`)} onFocus={() => setTouched(true)} className={cls}>
          {HOURS.map((x) => (
            <option key={x} value={x} className="text-ink">
              {x}
            </option>
          ))}
        </select>
        <span aria-hidden className="stat text-[24px] text-muted">
          :
        </span>
        <select aria-label={`${label}: минуты`} value={m} onChange={(e) => set(`${h}:${e.target.value}`)} onFocus={() => setTouched(true)} className={cls}>
          {minutes.map((x) => (
            <option key={x} value={x} className="text-ink">
              {x}
            </option>
          ))}
        </select>
      </div>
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
    <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden>
      <path d="M20 38 V16" stroke="#2F7D4F" strokeWidth="2.2" strokeLinecap="round" />
      {LEAVES.slice(0, n).map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="8" ry="4.2" transform={`rotate(${r} ${x} ${y})`} fill={n === 5 ? "#2F7D4F" : "#4FA36A"} />
      ))}
      {n === 5 && <circle cx="20" cy="8" r="3.4" fill="#EE8A4D" />}
    </svg>
  );
}

/** Sleep quality 1–5: leaf-density tiles with a 13px word under each one. */
export function SleepQualityField({ value, onChange, words }: { value: Scale5; onChange: (v: Scale5) => void; words: readonly [string, string, string, string, string] }) {
  const steps: Scale5[] = [1, 2, 3, 4, 5];
  return (
    <fieldset>
      <legend className="mb-2.5 text-[15px] font-semibold text-ink">Качество сна</legend>
      <div className="grid grid-cols-5 gap-2">
        {steps.map((n) => {
          const on = n === value;
          return (
            <label key={n} className="group flex cursor-pointer flex-col items-center gap-1.5">
              <input
                type="radio"
                name="sleepq"
                value={n}
                checked={on}
                onChange={() => {
                  tap();
                  onChange(n);
                }}
                className="peer sr-only"
                aria-label={`${n} из 5 — ${words[n - 1]!.toLowerCase()}`}
              />
              <span
                className={`pressable grid h-16 w-full place-items-center rounded-[20px] transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                  on ? "bg-steppe ring-2 ring-leaf ring-inset" : "bg-surface ring-1 ring-line ring-inset group-hover:bg-pressed"
                }`}
              >
                <Leaves n={n} />
              </span>
              <span aria-hidden className={`whitespace-nowrap text-center text-[13px] leading-tight ${on ? "font-semibold text-leaf-deep" : "text-muted"}`}>
                {words[n - 1]}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
