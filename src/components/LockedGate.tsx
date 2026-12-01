"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Oskin, type OskinStage } from "@/components/brand/Oskin";
import { btnPrimary } from "@/components/ui/controls";
import { db, PROFILE_KEY } from "@/lib/db";
import { FEATURE_HINT, FEATURE_LABEL, branchOf, featureForRoute, loadUnlocks, type FeatureId, type UnlockState } from "@/lib/unlocks";
import { isActive } from "@/lib/nav";
import { plural } from "@/lib/plural";

/** Routes that are never locked, whatever the unlock table says (safety, privacy, core loop). */
export const ALWAYS_OPEN: readonly string[] = ["/checkin/", "/tree/", "/library/", "/settings/", "/privacy/", "/welcome/"];

function gatedFeature(pathname: string): FeatureId | null {
  if (pathname === "/" || pathname === "" || ALWAYS_OPEN.some((h) => isActive(pathname, h))) return null;
  return featureForRoute(pathname);
}

/**
 * Shows the page only when its feature has opened on Өскін's branch; otherwise a calm «bud» screen.
 * Renders nothing until the state loads, so locked content never flashes.
 */
export function LockedGate({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const feature = gatedFeature(pathname);
  const [state, setState] = useState<{ path: string; unlocks: UnlockState | null } | null>(null);

  useEffect(() => {
    if (!feature) return;
    let alive = true;
    Promise.all([loadUnlocks(), db.settings.get(PROFILE_KEY)])
      // Guests (no consent yet) only reach guest pages, e.g. a friend's challenge link: never lock those.
      .then(([u, profile]) => {
        const consented = typeof (profile?.value as { consentAt?: unknown } | undefined)?.consentAt === "number";
        if (alive) setState({ path: pathname, unlocks: consented ? u : null });
      })
      // Fail open: a storage error must not hide a screen behind a bud.
      .catch(() => alive && setState({ path: pathname, unlocks: null }));
    return () => {
      alive = false;
    };
  }, [feature, pathname]);

  if (!feature) return <>{children}</>;
  if (!state || state.path !== pathname) return <div aria-busy="true" className="min-h-48" />;
  if (!state.unlocks || state.unlocks.open.has(feature)) return <>{children}</>;
  return <BudScreen feature={feature} unlocks={state.unlocks} />;
}

function BudScreen({ feature, unlocks }: { feature: FeatureId; unlocks: UnlockState }) {
  const left = Math.max(1, branchOf(feature).days - unlocks.daysWithData);
  return (
    <section aria-labelledby="bud-title" className="mx-auto flex max-w-md flex-col items-center px-2 py-8 text-center">
      <div className="relative">
        <Oskin stage={Math.min(4, unlocks.branch) as OskinStage} mood="calm" size={150} animated />
        <svg viewBox="0 0 40 52" width="40" className="absolute -right-6 bottom-6" aria-hidden>
          <path d="M20 50 V30" stroke="#2F7D4F" strokeWidth="3" strokeLinecap="round" />
          <path d="M20 32 C8 28 8 12 20 3 C32 12 32 28 20 32Z" fill="#E2F0DF" stroke="#4FA36A" strokeWidth="2" strokeDasharray="4 3" />
        </svg>
      </div>
      <p className="mt-5 text-[13px] font-semibold tracking-[0.07em] text-leaf-deep uppercase">{FEATURE_LABEL[feature]}</p>
      <h1 id="bud-title" className="mt-1 font-display text-[24px] leading-tight font-bold text-ink">
        Эта ветка ещё не распустилась
      </h1>
      <p className="mt-3 text-[17px] text-ink">{FEATURE_HINT[feature]}</p>
      <p className="mt-4 inline-flex rounded-full border-[1.5px] border-dashed border-leaf px-4 py-2 text-[15px] font-semibold text-ink">
        откроется через {left} {plural(left, ["день", "дня", "дней"])} с Минуткой
      </p>
      <p className="mt-3 text-[15px] text-muted">Считаются дни с Минуткой, пропуски ничего не отнимают.</p>
      <div className="mt-8 grid w-full gap-3">
        <Link href="/" className={btnPrimary}>
          На сегодня
        </Link>
        <Link href="/settings/" className="inline-flex min-h-11 items-center justify-center text-[15px] font-semibold text-link underline underline-offset-4">
          Показать всё
        </Link>
      </div>
    </section>
  );
}
