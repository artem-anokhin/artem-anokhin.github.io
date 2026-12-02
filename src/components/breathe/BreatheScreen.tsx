"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { tap } from "@/lib/haptics";
import { plural } from "@/lib/plural";
import { Button, buttonClass } from "@/components/ui/kit";
import { OskinHead, ShanyrakPaths } from "@/components/brand/Oskin";
import { EXHALE_MS, INHALE_MS, breathPhase } from "@/components/focus/BreatheScreen";

const LENGTHS = [1, 3, 5] as const;

type View = { kind: "intro" } | { kind: "run"; startedAt: number; minutes: number } | { kind: "done"; minutes: number };

/** «Дыхание» (brand): a 1–5 minute calm-down on the night surface with a breathing shanyrak. */
export function BreatheScreen() {
  const [view, setView] = useState<View>({ kind: "intro" });
  const [minutes, setMinutes] = useState<number>(1);
  const [now, setNow] = useState(() => Date.now());

  const running = view.kind === "run";
  useEffect(() => {
    if (!running) return;
    document.documentElement.dataset.immersive = "1";
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => {
      clearInterval(id);
      delete document.documentElement.dataset.immersive;
    };
  }, [running]);

  const elapsed = view.kind === "run" ? now - view.startedAt : 0;
  const phase = breathPhase(elapsed);
  const total = view.kind === "run" ? view.minutes * 60_000 : 0;

  // Soft haptic tick on each phase change.
  useEffect(() => {
    if (running) tap("light");
  }, [running, phase.inhale]);

  // Finish after the last full exhale.
  useEffect(() => {
    if (view.kind !== "run") return;
    const id = setTimeout(() => {
      tap("success");
      setView({ kind: "done", minutes: view.minutes });
    }, Math.max(0, view.startedAt + total - Date.now()));
    return () => clearTimeout(id);
  }, [view, total]);

  return (
    <div className="night min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <div className="flex h-14 shrink-0 items-center justify-between">
          <p className="type-label text-night-muted">Дыхание 4–6</p>
          <Link href="/focus/" aria-label="Закрыть дыхание" className="-mr-2 grid size-11 place-items-center rounded-full text-night-ink transition-colors active:bg-night-2">
            <X aria-hidden size={24} />
          </Link>
        </div>

        {view.kind === "intro" && (
          <>
            <div className="stagger flex flex-1 flex-col items-center justify-center-safe gap-8 py-6 text-center">
              <Shanyrak big={false} />
              <div>
                <h1 className="type-display text-night-ink">Дыхание</h1>
                <p className="mx-auto mt-3 max-w-[20rem] type-body text-night-muted">
                  Вдох 4 секунды, долгий выдох 6 секунд. Можно попробовать перед учёбой или тестом.
                </p>
              </div>
              <fieldset className="w-full max-w-sm">
                <legend className="sr-only">Длительность</legend>
                <div className="grid h-12 grid-cols-3 rounded-full bg-night-2 p-1">
                  {LENGTHS.map((m) => {
                    const on = m === minutes;
                    return (
                      <label
                        key={m}
                        className={`relative flex cursor-pointer items-center justify-center rounded-full text-[15px] leading-5 font-semibold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-link-night ${
                          on ? "bg-night-ink text-night shadow-[0_2px_0_var(--color-night-lip)]" : "text-night-muted"
                        }`}
                      >
                        <input type="radio" name="blen" value={m} checked={on} onChange={() => setMinutes(m)} className="sr-only" />
                        {m} мин
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            <div>
              <Button
                full
                onClick={() => {
                  const t = Date.now();
                  setNow(t);
                  setView({ kind: "run", startedAt: t, minutes });
                }}
              >
                Начать
              </Button>
              <p className="mt-4 text-center type-caption text-night-muted">
                Медленное дыхание (около 6 вдохов в минуту) связано с более спокойным состоянием; исследования небольшие.{" "}
                <a href="https://www.frontiersin.org/articles/10.3389/fnhum.2018.00353/full" target="_blank" rel="noopener noreferrer" className="font-semibold text-link-night underline underline-offset-2">
                  Обзор исследований
                  <span className="sr-only"> (откроется в новой вкладке)</span>
                </a>
                . Не является медицинской консультацией.
              </p>
            </div>
          </>
        )}

        {view.kind === "run" && (
          <div className="flex flex-1 flex-col items-center justify-center-safe gap-10 text-center">
            <Shanyrak big={phase.inhale} animate />
            <p className="type-display text-night-ink" aria-live="off">
              {phase.inhale ? "Вдох" : "Выдох"}
            </p>
            <p className="type-caption text-night-muted tabular-nums">Осталось {Math.max(0, Math.ceil((total - elapsed) / 1000))} с</p>
            <Button variant="night" onClick={() => setView({ kind: "intro" })} className="min-w-40">
              Остановить
            </Button>
          </div>
        )}

        {view.kind === "done" && (
          <div className="flex flex-1 flex-col items-center justify-center-safe gap-6 text-center" role="status">
            <OskinHead mood="happy" size={96} />
            <h1 className="type-display text-balance text-night-ink">
              {view.minutes} {plural(view.minutes, ["минута", "минуты", "минут"])} спокойного дыхания
            </h1>
            <p className="max-w-[20rem] type-body text-night-muted">Заметь, как ты себя чувствуешь. Если захочется, можно приступать к делу.</p>
            <div className="mt-2 flex w-full flex-col gap-2">
              <Link href="/focus/" className={buttonClass("primary", { full: true })}>
                К Тихому заходу
              </Link>
              <Link href="/" className={`${buttonClass("ghost", { full: true })} text-link-night`}>
                На главную
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Breathing shanyrak: scale 1 → 1.15 over the 4 s inhale, back to 1 over the 6 s exhale.
 * With reduced motion it stays still (the words «Вдох/Выдох» still guide the rhythm).
 */
function Shanyrak({ big, animate = false }: { big: boolean; animate?: boolean }) {
  return (
    <span
      aria-hidden
      data-testid="shanyrak"
      data-phase={big ? "inhale" : "exhale"}
      className="grid size-60 place-items-center [transform:scale(var(--s))] motion-reduce:[transform:none]"
      style={
        {
          "--s": big ? 1.15 : 1,
          transition: animate ? `transform ${big ? INHALE_MS : EXHALE_MS}ms cubic-bezier(0.45, 0, 0.55, 1)` : undefined,
        } as React.CSSProperties
      }
    >
      <svg viewBox="-110 -110 220 220" width="100%" height="100%">
        <circle r={104} fill="var(--color-apricot)" />
        <ShanyrakPaths color="rgba(27,37,64,.5)" />
      </svg>
    </span>
  );
}
