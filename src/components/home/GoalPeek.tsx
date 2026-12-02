"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronRight, Flag } from "lucide-react";
import type { Goal } from "@/lib/db";
import { goalProgress, listGoals, toggleStep } from "@/lib/goals";
import { tap } from "@/lib/haptics";
import { SectionHeader } from "@/components/ui/kit";

/** Today: the nearest active goal with its next step (one tap to tick it). */
export function GoalPeek() {
  const [goal, setGoal] = useState<Goal | null | undefined>(undefined);
  const [rev, setRev] = useState(0);

  useEffect(() => {
    let alive = true;
    listGoals()
      .then((g) => alive && setGoal(g.find((x) => !x.done) ?? null))
      .catch(() => alive && setGoal(null));
    return () => {
      alive = false;
    };
  }, [rev]);

  if (!goal) return null;
  const nextIdx = goal.steps.findIndex((s) => !s.done);
  const p = goalProgress(goal);

  return (
    <section aria-labelledby="goal-peek-h" className="mt-8">
      <SectionHeader id="goal-peek-h" title="Цель" action={{ label: "Все цели", href: "/goals/" }} />
      <div className="list">
        <Link href="/goals/" className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors active:bg-surface-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-s-rest-tint text-s-rest-ink">
            <Flag size={22} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate type-body-strong text-ink">{goal.title}</span>
            {goal.steps.length > 0 && (
              <span aria-hidden className="mt-2 block h-1.5 rounded-full bg-surface-2">
                <span className="block h-full rounded-full bg-leaf-strong" style={{ width: `${p * 100}%` }} />
              </span>
            )}
          </span>
          <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />
        </Link>
        {nextIdx >= 0 && (
          <button
            type="button"
            role="checkbox"
            aria-checked={false}
            onClick={async () => {
              await toggleStep(goal.id!, nextIdx).catch(() => null);
              tap("light");
              setRev((n) => n + 1);
            }}
            className="flex min-h-16 w-full items-center gap-3 border-t border-line px-4 py-3 text-left transition-colors active:bg-surface-3"
          >
            <span aria-hidden className="mx-1 grid size-8 shrink-0 place-items-center rounded-full border-2 border-line-strong">
              <Check size={14} strokeWidth={3} className="opacity-0" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block type-caption text-muted">Следующий шаг</span>
              <span className="block type-body text-ink">{goal.steps[nextIdx]!.text}</span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
