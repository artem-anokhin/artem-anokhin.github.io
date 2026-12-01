"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { db, dayKey, type Habit, type HabitLog } from "@/lib/db";
import { activeHabits, doneInLastDays, toggleHabit } from "@/lib/habits";
import { SPHERE_STYLE } from "@/lib/spheres";
import { tap } from "@/lib/haptics";
import { LEAF, SPHERE_TONE, TONE } from "@/components/library/tones";

/** «Привычки» block on Сегодня: one tap to mark, gentle «N из 7» instead of streaks. */
export function HabitsToday({ onChange }: { onChange?: () => void }) {
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const today = dayKey();

  const [rev, setRev] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([activeHabits(), db.habitLogs.toArray()])
      .then(([h, l]) => {
        if (!alive) return;
        setHabits(h);
        setLogs(l);
      })
      .catch(() => alive && setHabits([]));
    return () => {
      alive = false;
    };
  }, [rev]);

  async function toggle(id: number) {
    // Date at tap time, not render time (a screen left open past midnight).
    const res = await toggleHabit(id, dayKey()).catch(() => null);
    if (res === null) return;
    tap(res ? "success" : "light");
    setRev((n) => n + 1);
    onChange?.();
  }

  if (habits === null) return null;

  if (habits.length === 0) {
    return (
      <Link href="/habits/" className="flex min-h-[60px] items-center gap-3 rounded-[22px] border-2 border-dashed border-line bg-surface px-4 py-2 active:bg-pressed">
        <span className={`grid size-9 shrink-0 place-items-center ${LEAF} bg-steppe text-s-activity-ink`}>
          <Plus aria-hidden size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold text-ink">Добавь привычки</span>
          <span className="block text-[13px] text-muted">1–3 маленьких шага для фокуса</span>
        </span>
      </Link>
    );
  }

  const done = habits.filter((h) => logs.some((l) => l.habitId === h.id && l.date === today)).length;

  return (
    <section aria-labelledby="habits-h">
      <style>{LEAF_CHECK_CSS}</style>
      <div className="flex items-baseline justify-between px-1">
        <h2 id="habits-h" className="pb-2 font-display text-[18px] font-bold text-ink">
          Привычки · <span className="tabular-nums">{done}/{habits.length}</span>
        </h2>
        <Link href="/habits/" className="-my-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-link">
          Изменить
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-[22px] border border-line bg-surface">
        {habits.map((h) => {
          const st = SPHERE_STYLE[h.sphere];
          const tone = TONE[SPHERE_TONE[h.sphere]];
          const Icon = st.icon;
          const on = logs.some((l) => l.habitId === h.id && l.date === today);
          const week = doneInLastDays(logs, h.id!, today);
          return (
            <li key={h.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(h.id!)}
                className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2 text-left active:bg-pressed"
              >
                <span
                  aria-hidden
                  className={`grid size-8 shrink-0 place-items-center ${LEAF} transition-colors ${on ? "motion-safe:animate-[leaf-check_280ms_cubic-bezier(0.34,1.56,0.64,1)] bg-leaf text-white" : "border-2 border-leaf"}`}
                >
                  {on && <Check size={16} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[17px] ${on ? "text-muted" : "text-ink"}`}>{h.title}</span>
                  <span className="mt-1 flex items-center gap-2 text-[13px] text-muted">
                    <span aria-hidden className="flex gap-0.5">
                      {Array.from({ length: 7 }, (_, i) => (
                        <span key={i} className={`size-2 rounded-[0_70%_0_70%] ${i < week ? "bg-leaf" : "bg-line"}`} />
                      ))}
                    </span>
                    {week} из 7 дней
                  </span>
                </span>
                <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full ${tone.fill} ${tone.ink}`}>
                  <Icon size={16} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Habit check: the leaf fills with a soft overshoot (0.8 → 1.1 → 1, 280 ms); motion-safe only. */
const LEAF_CHECK_CSS = "@keyframes leaf-check{0%{transform:scale(.8)}60%{transform:scale(1.1)}100%{transform:scale(1)}}";
