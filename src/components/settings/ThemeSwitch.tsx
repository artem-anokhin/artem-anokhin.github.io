"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { applyTheme, readTheme, THEMES, type Theme } from "@/lib/theme";
import { DawnScene } from "@/components/brand/Oskin";
import { Card, SectionHeader, Segmented } from "@/components/ui/kit";

/** «Оформление»: Системная · Светлая · Тёмная. Applies instantly, remembered on this device. */
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Day palette pinned for the light preview, so it stays «day» inside the dark theme. */
const DAY_SCENE = {
  "--scene-disc": "#FCE3D0",
  "--scene-lines": "#FFFFFF",
  "--scene-hill-1": "#CBE3C6",
  "--scene-hill-2": "#B3D9AF",
  "--scene-stars": "0",
  background: "#F3F6FB",
} as CSSProperties;

type DocWithVT = Document & { startViewTransition?: (cb: () => void) => unknown };

export function ThemeSwitch() {
  // Server render (static export) has no storage: start as «Системная», then read the device choice.
  const theme = useSyncExternalStore(subscribe, readTheme, (): Theme => "system");
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const sync = () => setSystemDark(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  function pick(t: Theme) {
    const run = () => {
      applyTheme(t);
      listeners.forEach((fn) => fn());
    };
    // Crossfade between themes (§8.4); reduced motion switches at once.
    const doc = document as DocWithVT;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (doc.startViewTransition && !calm) doc.startViewTransition(run);
    else run();
  }

  const dark = theme === "dark" || (theme === "system" && systemDark);
  const preview = (isDark: boolean) => (
    <button
      type="button"
      aria-pressed={dark === isDark}
      aria-label={isDark ? "Тёмная тема" : "Светлая тема"}
      onClick={() => pick(isDark ? "dark" : "light")}
      className={`overflow-hidden rounded-field transition-shadow ${dark === isDark ? "shadow-[0_0_0_2px_var(--color-leaf-strong)]" : "shadow-[0_0_0_1px_var(--color-line)]"}`}
      style={isDark ? { background: "#0F1626" } : DAY_SCENE}
    >
      <DawnScene stage={1} night={isDark} height={72} className="block" />
    </button>
  );

  return (
    <section id="s-theme" aria-labelledby="s-theme-title" className="scroll-mt-6">
      <SectionHeader id="s-theme-title" title="Оформление" />
      <Card>
        <Segmented label="Оформление" options={THEMES} value={theme} onChange={pick} />
        <p className="mt-3 type-caption text-muted">Системная следует настройке телефона.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {preview(false)}
          {preview(true)}
        </div>
      </Card>
    </section>
  );
}
