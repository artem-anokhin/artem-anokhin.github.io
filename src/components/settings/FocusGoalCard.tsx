"use client";

import { useEffect, useState } from "react";
import { ChoiceField } from "@/components/ui/controls";
import { DEFAULT_GOAL, GOALS, getFocusGoal, setFocusGoal, type Goal } from "@/lib/focusGoal";
import { groupBox, groupFooter, groupTitle } from "./style";

const OPTIONS = GOALS.map((g) => ({ value: String(g), label: `${g} мин` }));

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

  async function change(v: string) {
    const saved = await setFocusGoal(Number(v)).catch(() => null);
    if (saved) setGoal(saved);
  }

  return (
    <section aria-labelledby="s-goal">
      <h2 id="s-goal" className={groupTitle}>
        Цель фокуса
      </h2>
      <div className={`${groupBox} p-4`}>
        <ChoiceField legend="Минут фокус-сессий в день" name="goal" value={String(goal)} options={OPTIONS} onChange={change} columns={2} />
      </div>
      <p className={groupFooter}>Кольцо «Фокус» на главной замкнётся, когда наберёте эти минуты. Начните с малого.</p>
    </section>
  );
}
