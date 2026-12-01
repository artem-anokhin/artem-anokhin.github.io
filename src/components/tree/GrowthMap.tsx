"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Oskin, type OskinStage } from "@/components/brand/Oskin";
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, type Branch, type FeatureId, type UnlockState } from "@/lib/unlocks";
import { plural } from "@/lib/plural";

/** Where each feature lives. */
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

type NodeKind = "done" | "now" | "bud";

const days = (n: number) => `${n} ${plural(n, ["день", "дня", "дней"])}`;

/** Leaf-drop marker: filled = open, thick ring = where you are now, dashed = a bud that opens later. */
function LeafDrop({ kind }: { kind: NodeKind }) {
  const look =
    kind === "done"
      ? "border-2 border-leaf bg-leaf"
      : kind === "now"
        ? "border-[3px] border-leaf-deep bg-surface dark:border-leaf"
        : "border-2 border-dashed border-[#9FC79A] bg-bg";
  return <span aria-hidden className={`block size-5 shrink-0 -rotate-45 rounded-[50%_50%_50%_4px] ${look}`} />;
}

/** «Карта роста»: a vertical branch with five nodes. Nothing here can be lost; locked parts are buds. */
export function GrowthMap({ unlocks }: { unlocks: UnlockState }) {
  const [sheet, setSheet] = useState<Branch | null>(null);

  return (
    <section aria-labelledby="map-title">
      <h2 id="map-title" className="px-1 pb-3 font-display text-[20px] font-bold text-ink">
        Карта роста
      </h2>
      <ol className="relative space-y-1">
        <span aria-hidden className="absolute top-6 bottom-6 left-[17px] w-[3px] rounded-full bg-[#9FC79A]" />
        {BRANCHES.map((b) => {
          const kind: NodeKind = b.stage < unlocks.branch ? "done" : b.stage === unlocks.branch ? "now" : "bud";
          const left = b.days - unlocks.daysWithData;
          const when = kind === "bud" ? (b.stage === unlocks.branch + 1 ? `через ${days(left)}` : `с ~${b.days}-го дня`) : kind === "now" ? "ты здесь" : "открыто";
          const openFeatures = b.features.filter((f) => unlocks.open.has(f));
          const head = (
            <>
              <LeafDrop kind={kind} />
              <Oskin stage={b.stage as OskinStage} mood={kind === "bud" ? "sleepy" : "calm"} size={40} noGround className={kind === "bud" ? "opacity-60" : undefined} />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[16px] font-bold text-ink">{b.name}</span>
                <span className={`block text-[13px] ${kind === "now" ? "font-semibold text-leaf-deep dark:text-leaf" : "text-muted"}`}>{when}</span>
              </span>
            </>
          );
          return (
            <li key={b.name} className="relative">
              {kind === "bud" ? (
                <button
                  type="button"
                  onClick={() => setSheet(b)}
                  aria-label={`${b.name}: ${when}. Что откроется`}
                  className="flex min-h-14 w-full items-center gap-3 rounded-[20px] pl-2 pr-3 text-left active:bg-pressed"
                >
                  {head}
                  <span aria-hidden className="text-[20px] text-chevron">›</span>
                </button>
              ) : (
                <div className="flex min-h-14 items-center gap-3 pl-2 pr-3">{head}</div>
              )}
              {kind === "bud" && openFeatures.length === 0 ? (
                <p className="pb-2 pl-[86px] text-[13px] text-muted">{b.features.map((f) => FEATURE_LABEL[f]).join(" · ")}</p>
              ) : (
                <ul className="flex flex-wrap gap-2 pb-3 pl-[86px]" aria-label={`Открыто: ${b.name}`}>
                  {b.features.map((f) =>
                    unlocks.open.has(f) ? (
                      <li key={f}>
                        <Link href={FEATURE_HREF[f]} className="inline-flex min-h-11 items-center rounded-full bg-soft px-3.5 text-[14px] font-semibold text-link">
                          {FEATURE_LABEL[f]}
                        </Link>
                      </li>
                    ) : (
                      <li key={f} className="inline-flex min-h-11 items-center rounded-full border border-dashed border-[#9FC79A] px-3.5 text-[14px] text-muted">
                        {FEATURE_LABEL[f]}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      {sheet && <BudSheet branch={sheet} unlocks={unlocks} onClose={() => setSheet(null)} />}
    </section>
  );
}

function BudSheet({ branch, unlocks, onClose }: { branch: Branch; unlocks: UnlockState; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  const left = Math.max(0, branch.days - unlocks.daysWithData);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bud-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-[28px] bg-surface px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="text-[12px] font-semibold tracking-[.07em] text-leaf-deep uppercase dark:text-leaf">Бутон · ветка {branch.stage + 1}</p>
            <h3 id="bud-title" className="mt-1 font-display text-[22px] font-bold text-ink">
              {branch.name}
            </h3>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Закрыть" className="grid size-11 place-items-center rounded-full bg-fill text-ink">
            <X aria-hidden size={20} />
          </button>
        </div>
        <ul className="mt-4 space-y-3">
          {branch.features.map((f) => (
            <li key={f} className="rounded-[20px] bg-garden p-3.5">
              <p className="font-semibold text-ink">{FEATURE_LABEL[f]}</p>
              <p className="text-[14px] text-muted">{FEATURE_HINT[f]}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[15px] text-ink">
          Распустится на {branch.days}-й день с Минуткой
          {left > 0 ? ` — осталось ${days(left)}.` : "."} Дни не сгорают: пропуск ничего не отнимает.
        </p>
        <Link href="/settings/#s-garden" className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-link">
          Хочешь всё сразу? Это в настройках
        </Link>
      </div>
    </div>
  );
}
