/**
 * Минутка step 1 «Быстрый пульс»: answers relative to yesterday, written into the existing
 * check-in fields (no new data). Energy → mind.mood, tension → mind.stress, bedtime slot → sleep.bedtime.
 */

import type { CheckInData, Scale5, SphereKey } from "./checkin";

export type Delta = -1 | 0 | 1;
export type BedSlot = "early" | "mid" | "late" | "night";
export type Pulse = { energy?: Delta; tension?: Delta; bed?: BedSlot };

export const ENERGY: readonly { value: Delta; label: string }[] = [
  { value: -1, label: "Хуже" },
  { value: 0, label: "Так же" },
  { value: 1, label: "Лучше" },
];
export const TENSION: readonly { value: Delta; label: string }[] = [
  { value: -1, label: "Меньше" },
  { value: 0, label: "Так же" },
  { value: 1, label: "Больше" },
];
export const BED_SLOTS: readonly { value: BedSlot; label: string; time: string }[] = [
  { value: "early", label: "до 23", time: "22:30" },
  { value: "mid", label: "23–00", time: "23:30" },
  { value: "late", label: "00–02", time: "01:00" },
  { value: "night", label: "после 2", time: "02:30" },
];

const clamp = (n: number) => Math.max(1, Math.min(5, n)) as Scale5;

/** Applies the pulse to `base` (yesterday's values, or today's when editing). Returns the data and spheres it answered. */
export function applyPulse(base: CheckInData, p: Pulse): { data: CheckInData; answered: SphereKey[] } {
  const answered: SphereKey[] = [];
  let data = base;
  if (p.energy !== undefined || p.tension !== undefined) {
    data = {
      ...data,
      mind: {
        ...data.mind,
        mood: p.energy !== undefined ? clamp(base.mind.mood + p.energy) : data.mind.mood,
        stress: p.tension !== undefined ? clamp(base.mind.stress + p.tension) : data.mind.stress,
      },
    };
    answered.push("mind");
  }
  const slot = BED_SLOTS.find((s) => s.value === p.bed);
  if (slot) {
    data = { ...data, sleep: { ...data.sleep, bedtime: slot.time } };
    answered.push("sleep");
  }
  return { data, answered };
}
