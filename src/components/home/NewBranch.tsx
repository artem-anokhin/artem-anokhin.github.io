"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { BookHeart, CalendarRange, ChartLine, Flag, Flower2, Sparkles, Timer, Wind, Zap, type LucideIcon } from "lucide-react";
import { DawnScene, type OskinStage } from "@/components/brand/Oskin";
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, type FeatureId } from "@/lib/unlocks";
import { LEAF_PATH, buttonClass } from "@/components/ui/kit";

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
  recipe: "/recipe/",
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

/** «Открылся / Открылась / Открылось / Открылись» by the label's gender and number. */
const OPENED: Record<FeatureId, string> = {
  minutka: "Открылась",
  plan: "Открылся",
  focus: "Открылся",
  breathe: "Открылось",
  tests: "Открылись",
  insights: "Открылись",
  experiment: "Открылся",
  stats: "Открылась",
  recipe: "Открылся",
  habits: "Открылись",
  goals: "Открылись",
  chapter: "Открылись",
};

/**
 * «Новая ветка» (APP-DESIGN §7.12): a full-screen moment when Өскін grows a branch the user has not
 * celebrated yet. Shown only on «Сегодня». Calm, no confetti; CSS-only motion, off with reduced motion.
 */
export function NewBranch({ branch, onDone }: { branch: number; onDone: () => void }) {
  const b = BRANCHES.find((x) => x.stage === branch) ?? BRANCHES[0]!;
  const main = b.features[0]!;
  const more = b.features.slice(1).map((f) => FEATURE_LABEL[f]);
  const Icon = ICON[main] ?? Flower2;
  const tryRef = useRef<HTMLAnchorElement>(null);
  const laterRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.immersive = "1";
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    tryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onDone();
      if (e.key !== "Tab") return;
      // Focus trap: Tab / Shift+Tab cycle between the two actions only.
      const first = tryRef.current;
      const last = laterRef.current;
      if (!first || !last) return;
      e.preventDefault();
      const active = document.activeElement;
      if (e.shiftKey) (active === first ? last : first).focus();
      else (active === last ? first : last).focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.immersive;
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [onDone]);

  // Portalled to <body> so no transformed ancestor (page entrance animation) can trap `fixed`.
  // Rendered only after a client-side state change, so `document` exists.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nb-title"
      aria-describedby="nb-hint"
      className="fixed inset-0 z-[100] h-[100dvh] w-full animate-[scrim-in_200ms_linear] overflow-y-auto overscroll-contain bg-bg text-ink"
    >
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col pt-[calc(env(safe-area-inset-top)+48px)] pb-[calc(env(safe-area-inset-bottom)+16px)] text-center">
        <p className="px-5 type-label-caps text-leaf-deep">Новая ветка · {b.name}</p>

        <div className="relative mt-4 animate-rise">
          <DawnScene stage={branch as OskinStage} mood="happy" prop="arms-up" height={280} heroScale={branch <= 1 ? 1.6 : 1.15} animated title={`Өскін: ${b.name}`} />
          <span aria-hidden className="absolute top-3 left-[calc(50%+64px)] animate-[pop_400ms_var(--ease-spring)_450ms_both]">
            <svg viewBox="7 1 10 14" width={40} height={56} className="overflow-visible">
              <path d={LEAF_PATH} style={{ fill: "var(--color-leaf-strong)" }} />
            </svg>
            <Icon size={20} strokeWidth={2.2} className="absolute top-[22px] left-[10px] text-white" />
          </span>
        </div>

        <div className="stagger px-5">
          <h2 id="nb-title" className="mt-8 type-display text-balance text-ink">
            {OPENED[main]} {FEATURE_LABEL[main]}
          </h2>
          <p id="nb-hint" className="mt-2 type-body text-ink-2">
            {FEATURE_HINT[main]}
          </p>
          {more.length > 0 && <p className="mt-4 type-caption text-muted">А ещё на этой ветке: {more.join(", ")}</p>}
        </div>

        <div className="min-h-6 flex-1" />
        <div className="flex flex-col gap-2 px-5 pt-3">
          <Link ref={tryRef} href={FEATURE_HREF[main]} onClick={onDone} className={buttonClass("primary", { full: true })}>
            Попробовать
          </Link>
          <button ref={laterRef} type="button" onClick={onDone} className={buttonClass("ghost", { full: true })}>
            Позже
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
