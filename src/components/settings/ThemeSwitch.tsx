"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, readTheme, THEMES, type Theme } from "@/lib/theme";
import { groupBox, groupFooter, groupTitle } from "./style";

/** «Оформление»: Системная · Светлая · Тёмная. Applies instantly, remembered on this device. */
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function ThemeSwitch() {
  // Server render (static export) has no storage: start as «Системная», then read the device choice.
  const theme = useSyncExternalStore(subscribe, readTheme, (): Theme => "system");

  function pick(t: Theme) {
    applyTheme(t);
    listeners.forEach((fn) => fn());
  }

  return (
    <section id="s-theme" aria-labelledby="s-theme-title" className="scroll-mt-6">
      <h2 id="s-theme-title" className={groupTitle}>
        Оформление
      </h2>
      <div className={groupBox}>
        <div role="radiogroup" aria-labelledby="s-theme-title" className="grid grid-cols-3 gap-1 rounded-2xl bg-fill p-1 m-3">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={theme === t.value}
              onClick={() => pick(t.value)}
              className={`min-h-11 rounded-xl text-[15px] font-semibold transition-colors ${
                theme === t.value ? "bg-surface text-ink shadow-[0_2px_0_var(--color-line)]" : "text-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <p className={groupFooter}>«Системная» повторяет настройку телефона. Тёмная тема — ночная степь.</p>
    </section>
  );
}
