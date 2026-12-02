"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { tap } from "@/lib/haptics";
import { plural } from "@/lib/plural";
import { Button, buttonClass } from "@/components/ui/kit";
import { Orb } from "@/components/brand/Orb";
import { EXHALE_MS, INHALE_MS, breathPhase } from "@/components/focus/BreatheScreen";

const LENGTHS = [1, 3, 5] as const;

type View = { kind: "intro" } | { kind: "run"; startedAt: number; minutes: number } | { kind: "done"; minutes: number };

/** «Дыхание» (screen 20): a 1–5 minute calm-down with a breathing sphere. */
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

  const left = Math.max(0, total - elapsed);
  const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")}`;

  return (
    <div className="min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+16px)] text-center">
        <div className="flex h-12 w-full shrink-0 items-center justify-between">
          <Link href="/" aria-label="Закрыть дыхание" className="grid size-10 place-items-center rounded-full bg-chip text-ink">
            <ChevronLeft aria-hidden size={22} />
          </Link>
          <p className="text-[17px] font-extrabold">Дыхание</p>
          <span className="size-10" />
        </div>
        <span className="mt-1 rounded-full bg-t1 px-3.5 py-2 text-[13px] font-bold text-ink">Вдох 4 · выдох 6</span>

        {view.kind === "intro" && (
          <>
            <Shanyrak big={false} />
            <h1 className="mt-4 type-display text-ink">Дыхание</h1>
            <p className="mx-auto mt-2 max-w-[20rem] type-body text-muted">Вдох 4 секунды, долгий выдох 6 секунд. Можно попробовать перед учёбой или тестом.</p>
            <fieldset className="mt-5 w-full max-w-sm">
              <legend className="sr-only">Длительность</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {LENGTHS.map((m) => (
                  <label key={m} className="choice relative flex h-11 cursor-pointer items-center justify-center rounded-full text-[15px]">
                    <input type="radio" name="blen" value={m} checked={m === minutes} onChange={() => setMinutes(m)} className="sr-only" />
                    {m} мин
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex-1" />
            <div className="mt-6 w-full">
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
              <p className="mt-4 text-center type-caption text-muted">
                Медленное дыхание (около 6 вдохов в минуту) связано с более спокойным состоянием; исследования небольшие.{" "}
                <a href="https://www.frontiersin.org/articles/10.3389/fnhum.2018.00353/full" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-text underline underline-offset-2">
                  Обзор исследований
                  <span className="sr-only"> (откроется в новой вкладке)</span>
                </a>
                . Не является медицинской консультацией.
              </p>
            </div>
          </>
        )}

        {view.kind === "run" && (
          <>
            <Shanyrak big={phase.inhale} animate />
            <p className="mt-4 text-[17px] font-semibold text-muted" aria-live="off">
              {phase.inhale ? "Вдох" : "Выдох"}
            </p>
            <p className="text-[54px] leading-[1.05] font-extrabold tracking-[-0.05em] tabular-nums" aria-hidden>
              {clock(elapsed)}
            </p>
            <p className="text-[13px] font-bold text-muted tabular-nums">
              из {clock(total)} · <span>Осталось {Math.ceil(left / 1000)} с</span>
            </p>
            <div className="glass mt-4 flex w-full items-center gap-3 p-4 text-left">
              <span aria-hidden className="size-9 shrink-0 rounded-xl bg-t1" />
              <div>
                <p className="text-[14px] font-extrabold">Опусти плечи</p>
                <p className="text-[12px] text-muted">Найди ритм, в котором легко</p>
              </div>
            </div>
            <div className="flex-1" />
            <div className="mt-6 w-full">
              <Button variant="secondary" full onClick={() => setView({ kind: "intro" })}>
                Остановить
              </Button>
            </div>
          </>
        )}

        {view.kind === "done" && (
          <div className="flex flex-1 flex-col items-center justify-center-safe gap-6" role="status">
            <Orb size={96} />
            <h1 className="type-display text-balance text-ink">
              {view.minutes} {plural(view.minutes, ["минута", "минуты", "минут"])} спокойного дыхания
            </h1>
            <p className="max-w-[20rem] type-body text-muted">Заметь, как ты себя чувствуешь. Если захочется, можно приступать к делу.</p>
            <div className="mt-2 flex w-full flex-col gap-2">
              <Link href="/focus/" className={buttonClass("primary", { full: true })}>
                К Тихому заходу
              </Link>
              <Link href="/" className={buttonClass("secondary", { full: true })}>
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
 * Breathing sphere (screen 20): halo, glass ring and the orb; scale 1 → 1.15 over the 4 s inhale,
 * back over the 6 s exhale. With reduced motion it stays still (the words still guide the rhythm).
 */
function Shanyrak({ big, animate = false }: { big: boolean; animate?: boolean }) {
  return (
    <span aria-hidden className="relative mt-4 block size-[280px] shrink-0">
      <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,211,184,.7),rgba(251,216,232,.35)_60%,transparent_72%)]" />
      <span className="absolute inset-[34px] rounded-full border-2 border-glass-border bg-white/25" />
      <span
        data-testid="shanyrak"
        data-phase={big ? "inhale" : "exhale"}
        className="orb absolute inset-[74px] [transform:scale(var(--s))] motion-reduce:[transform:none]"
        style={
          {
            "--s": big ? 1.15 : 1,
            transition: animate ? `transform ${big ? INHALE_MS : EXHALE_MS}ms cubic-bezier(0.45, 0, 0.55, 1)` : undefined,
          } as React.CSSProperties
        }
      />
    </span>
  );
}
