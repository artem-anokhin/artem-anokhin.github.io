"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { db, dayKey, type Habit, type HabitLog } from "@/lib/db";
import { activeHabits, doneInLastDays, toggleHabit } from "@/lib/habits";
import { SPHERE_STYLE } from "@/lib/spheres";
import { tap } from "@/lib/haptics";
import { LeafProgress, List, SectionHeader } from "@/components/ui/kit";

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
      <Link href="/habits/" className="flex min-h-16 items-center gap-3 rounded-card border-[1.5px] border-dashed border-line-strong p-4 transition-colors active:bg-surface-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-field bg-steppe text-leaf-deep">
          <Plus aria-hidden size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block type-body-strong text-ink">Добавь привычки</span>
          <span className="block type-caption text-muted">1–3 маленьких шага для фокуса</span>
        </span>
      </Link>
    );
  }

  const done = habits.filter((h) => logs.some((l) => l.habitId === h.id && l.date === today)).length;

  return (
    <section aria-labelledby="habits-h">
      <SectionHeader id="habits-h" title="Привычки" meta={`${done} из ${habits.length}`} action={{ label: "Изменить", href: "/habits/" }} />
      <List>
        {habits.map((h) => {
          const st = SPHERE_STYLE[h.sphere];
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
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-3"
              >
                <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-field ${st.tint} ${st.ink}`}>
                  <Icon size={22} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block type-body-strong ${on ? "text-muted" : "text-ink"}`}>{h.title}</span>
                  <span className="mt-1.5 flex items-center gap-2">
                    <LeafProgress size="s" total={7} done={week} label={`${week} из 7 дней`} />
                    <span aria-hidden className="type-caption text-muted">
                      {week} из 7
                    </span>
                  </span>
                </span>
                <span
                  aria-hidden
                  className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${
                    on ? "bg-leaf-strong text-white motion-safe:animate-pop" : "shadow-[inset_0_0_0_2px_var(--color-line-strong)]"
                  }`}
                >
                  {on && <Check size={18} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </List>
    </section>
  );
}
