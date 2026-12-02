"use client";

import { useEffect, useState } from "react";
import { loadUnlocks, setShowAll } from "@/lib/unlocks";
import { SectionHeader, Toggle } from "@/components/ui/kit";

/** «Показать все функции сразу»: skips the gradual opening of Сад branches. Safety and data tools are never locked anyway. */
export function GardenToggle() {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    loadUnlocks()
      .then((u) => alive && setOn(u.showAll))
      .catch(() => alive && setOn(false));
    return () => {
      alive = false;
    };
  }, []);

  async function toggle() {
    if (on === null) return;
    const value = !on;
    setOn(value);
    setError(false);
    try {
      await setShowAll(value);
    } catch {
      setOn(!value);
      setError(true);
    }
  }

  return (
    <section id="s-garden" aria-labelledby="s-garden-title" className="scroll-mt-6">
      <SectionHeader id="s-garden-title" title="Сад" />
      <div className="overflow-hidden rounded-card bg-surface e1">
        {on === null ? <div aria-busy="true" className="h-16" /> : <Toggle checked={on} onChange={toggle} label="Показать все функции сразу" />}
      </div>
      <p role="status" className={`mt-2 px-1 type-caption ${error ? "text-danger" : "text-muted"}`}>
        {error
          ? "Не получилось сохранить. Попробуй ещё раз."
          : "Обычно ветки Өскіна распускаются постепенно, с днями Минутки. Помощь, экспорт и удаление открыты всегда."}
      </p>
    </section>
  );
}
