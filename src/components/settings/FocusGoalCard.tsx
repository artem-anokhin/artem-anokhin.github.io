"use client";

import { useEffect, useState } from "react";
import { ChoiceTile, SectionHeader } from "@/components/ui/kit";
import { DEFAULT_GOAL, GOALS, getFocusGoal, setFocusGoal, type Goal } from "@/lib/focusGoal";

/** «Цель фокуса»: minutes per day that close the focus ring on Today. */
export function FocusGoalCard() {
  const [goal, setGoal] = useState<Goal>(DEFAULT_GOAL);

  useEffect(() => {
    let alive = true;
    getFocusGoal()
      .then((g) => alive && setGoal(g))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function change(v: number) {
    const saved = await setFocusGoal(v).catch(() => null);
    if (saved) setGoal(saved);
  }

  return (
    <section aria-labelledby="s-goal">
      <SectionHeader id="s-goal" title="Цель фокуса" />
      <div role="group" aria-label="Минут фокус-сессий в день" className="grid grid-cols-2 gap-2">
        {GOALS.map((g) => (
          <ChoiceTile key={g} selected={goal === g} value={g} caption="мин в день" aria-label={`${g} мин`} onClick={() => change(g)} />
        ))}
      </div>
      <p className="mt-2 px-1 type-caption text-muted">Кольцо «Фокус» на главной замкнётся, когда наберёшь эти минуты. Начни с малого.</p>
    </section>
  );
}
