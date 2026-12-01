"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BookHeart, CalendarRange, ChartLine, Flag, Flower2, Sparkles, Timer, Wind, Zap, type LucideIcon } from "lucide-react";
import { Oskin, type OskinStage } from "@/components/brand/Oskin";
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, type FeatureId } from "@/lib/unlocks";
import { btnPrimary } from "@/components/ui/controls";

/** Where «Попробовать» leads for each feature. */
export const FEATURE_HREF: Record<FeatureId, string> = {
  minutka: "/checkin/",
  plan: "/",
  focus: "/focus/",
  breathe: "/breathe/",
  tests: "/tests/",
  insights: "/insights/",
  experiment: "/insights/",
  stats: "/stats/",
  recipe: "/insights/",
  habits: "/habits/",
  goals: "/goals/",
  chapter: "/week/",
};

const ICON: Record<FeatureId, LucideIcon> = {
  minutka: Sparkles,
  plan: Flag,
  focus: Timer,
  breathe: Wind,
  tests: Zap,
  insights: Sparkles,
  experiment: Sparkles,
  stats: ChartLine,
  recipe: BookHeart,
  habits: Flag,
  goals: Flag,
  chapter: CalendarRange,
};

/**
 * «Новая ветка»: a full-screen sheet when Өскін grows a branch the user has not celebrated yet.
 * Shown only on «Сегодня» (never inside the Минутка). Calm, no confetti; motion is CSS-only and
 * switched off by prefers-reduced-motion.
 */
export function NewBranch({ branch, onDone }: { branch: number; onDone: () => void }) {
  const b = BRANCHES.find((x) => x.stage === branch) ?? BRANCHES[0]!;
  const main = b.features[0]!;
  const more = b.features.slice(1).map((f) => FEATURE_LABEL[f]);
  const Icon = ICON[main] ?? Flower2;
  const tryRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.immersive = "1";
    tryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onDone();
    document.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.immersive;
      document.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="nb-title" aria-describedby="nb-hint" className="fixed inset-0 z-50 overflow-y-auto bg-steppe">
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center px-6 pt-[max(48px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))] text-center">
        <p className="text-[12px] font-semibold tracking-[0.07em] text-leaf-deep uppercase">Новая ветка · {b.name}</p>

        <div className="relative mt-6 animate-rise">
          <span aria-hidden className="absolute inset-x-4 top-2 bottom-8 rounded-full bg-apricot-soft" />
          <Oskin stage={branch as OskinStage} mood="surprised" prop="arms-up" size={200} animated className="relative" />
          <span aria-hidden className="absolute top-6 -right-2 grid size-14 animate-pop place-items-center rounded-full bg-surface text-leaf-deep shadow-[0_4px_0_var(--color-leaf-deep)]">
            <Icon size={26} strokeWidth={2.2} />
          </span>
        </div>

        <h2 id="nb-title" className="mt-6 font-display text-[26px] leading-tight font-bold text-ink">
          Открылся: {FEATURE_LABEL[main]}
        </h2>
        <p id="nb-hint" className="mt-2 text-[17px] text-ink">
          {FEATURE_HINT[main]}
        </p>
        {more.length > 0 && <p className="mt-2 text-[15px] text-muted">А ещё на этой ветке: {more.join(", ")}</p>}
        <p className="mt-4 text-[15px] text-muted">Өскін подрос: ты возвращаешься к себе день за днём. Спешить некуда.</p>

        <div className="mt-auto grid w-full gap-2 pt-8">
          <Link ref={tryRef} href={FEATURE_HREF[main]} onClick={onDone} className={`${btnPrimary} btn-lip w-full`}>
            Попробовать
          </Link>
          <button type="button" onClick={onDone} className="inline-flex min-h-11 items-center justify-center text-[17px] font-semibold text-link">
            Позже
          </button>
        </div>
      </div>
    </div>
  );
}
