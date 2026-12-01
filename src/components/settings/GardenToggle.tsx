"use client";

import { useEffect, useState } from "react";
import { loadUnlocks, setShowAll } from "@/lib/unlocks";
import { groupBox, groupFooter, groupTitle } from "./style";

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
      <h2 id="s-garden-title" className={groupTitle}>
        Сад
      </h2>
      <div className={groupBox}>
        <button
          type="button"
          role="switch"
          aria-checked={on === true}
          disabled={on === null}
          onClick={toggle}
          className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-pressed"
        >
          <span className="flex-1 text-[17px] text-ink">Показать все функции сразу</span>
          <span aria-hidden className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${on ? "bg-leaf" : "bg-fill-strong"}`}>
            <span className={`absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
          </span>
        </button>
      </div>
      <p role="status" className={groupFooter}>
        {error
          ? "Не получилось сохранить. Попробуй ещё раз."
          : "Обычно ветки Өскіна распускаются постепенно, с днями Минутки. Включи, если хочешь всё сразу. Помощь, экспорт и удаление открыты всегда."}
      </p>
    </section>
  );
}
