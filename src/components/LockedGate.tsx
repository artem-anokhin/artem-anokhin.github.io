"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { Bud, LeafProgress, buttonClass } from "@/components/ui/kit";
import { db, PROFILE_KEY } from "@/lib/db";
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, branchOf, featureForRoute, loadUnlocks, type FeatureId, type UnlockState } from "@/lib/unlocks";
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

/** Labels that read as plural in Russian («Мини-тесты распустятся»). */
const PLURAL: ReadonlySet<FeatureId> = new Set<FeatureId>(["tests", "insights", "habits", "goals", "chapter"]);

/** Direct link to a closed route: the bud sheet content (APP-DESIGN §7.11) as a screen with «Назад». */
function BudScreen({ feature, unlocks }: { feature: FeatureId; unlocks: UnlockState }) {
  const b = branchOf(feature);
  const days = unlocks.daysWithData;
  const left = Math.max(1, b.days - days);
  // Long branches (Цветёт, 30 days) count leaves from the previous branch so the row fits 360 px.
  const prev = b.days > 14 ? (BRANCHES.filter((x) => x.days < b.days).at(-1)?.days ?? 0) : 0;
  const total = b.days - prev;
  const done = Math.min(total, Math.max(0, days - prev));
  return (
    <section aria-labelledby="bud-title" className="mx-auto flex max-w-md flex-col">
      <div className="flex h-14 items-center">
        <button type="button" onClick={() => window.history.back()} className={`${buttonClass("ghost")} -ml-3 gap-1 pl-2`}>
          <ChevronLeft aria-hidden /> Назад
        </button>
      </div>
      <div className="flex flex-col items-center pt-8 text-center">
        <Bud size={48} />
        <p className="mt-6 type-label text-leaf-deep">Ветка «{b.name}»</p>
        <h1 id="bud-title" className="mt-2 type-title text-balance text-ink">
          {FEATURE_LABEL[feature]} {PLURAL.has(feature) ? "распустятся" : "распустится"} через {left} {plural(left, ["день", "дня", "дней"])}
        </h1>
        <p className="mt-2 max-w-[20rem] type-body text-ink-2">{FEATURE_HINT[feature]}</p>
        <LeafProgress className="mt-6" total={total} done={done} label={`${done} из ${total} дней с Минуткой до ветки «${b.name}»`} />
        <p className="mt-3 type-caption text-muted">Считаются дни с Минуткой, пропуски ничего не отнимают.</p>
      </div>
      <div className="mt-8 flex flex-col gap-2">
        <Link href="/checkin/" className={buttonClass("primary", { full: true })}>
          Сделать Минутку
        </Link>
        <Link href="/settings/" className={buttonClass("ghost", { full: true })}>
          Открыть всё сразу
        </Link>
      </div>
    </section>
  );
}
