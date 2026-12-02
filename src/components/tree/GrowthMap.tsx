"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Bud, LeafProgress, Sheet, buttonClass } from "@/components/ui/kit";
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
  recipe: "/recipe/",
  habits: "/habits/",
  goals: "/goals/",
  chapter: "/week/",
};

type NodeKind = "done" | "now" | "bud";

const days = (n: number) => `${n} ${plural(n, ["день", "дня", "дней"])}`;
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/** «Карта роста»: one vertical branch. Nothing here can be lost; locked parts are buds that open a sheet. */
export function GrowthMap({ unlocks }: { unlocks: UnlockState }) {
  const [sheet, setSheet] = useState<Branch | null>(null);

  const kindOf = (b: Branch): NodeKind => (b.stage < unlocks.branch ? "done" : b.stage === unlocks.branch ? "now" : "bud");
  const next = unlocks.next;

  const features = (b: Branch, kind: NodeKind) => {
    const open = b.features.filter((f) => unlocks.open.has(f));
    if (kind === "bud" && open.length === 0) return <p className="pb-2 type-caption text-muted">{b.features.map((f) => FEATURE_LABEL[f]).join(" · ")}</p>;
    return (
      <p className="-mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px]" aria-label={`Открыто: ${b.name}`}>
        {b.features.map((f, n) => (
          <span key={f} className="inline-flex items-center gap-x-1.5">
            {n > 0 && (
              <span aria-hidden className="text-muted">
                ·
              </span>
            )}
            {unlocks.open.has(f) ? (
              <Link href={FEATURE_HREF[f]} className="-my-1 inline-flex min-h-11 items-center text-accent-text">
                {FEATURE_LABEL[f]}
              </Link>
            ) : (
              <span className="-my-1 inline-flex min-h-11 items-center font-normal text-muted">{FEATURE_LABEL[f]}</span>
            )}
          </span>
        ))}
      </p>
    );
  };

  return (
    <section aria-labelledby="map-title">
      <h2 id="map-title" className="sr-only">
        Карта роста
      </h2>
      <ol className="glass px-4 py-1">
        {BRANCHES.map((b, i) => {
          const kind = kindOf(b);
          const left = b.days - unlocks.daysWithData;
          const when = kind === "bud" ? (b.stage === unlocks.branch + 1 ? `через ${days(left)}` : `с ~${b.days}-го дня`) : kind === "now" ? "ты здесь" : "открыто";
          const last = i === BRANCHES.length - 1;
          const dot =
            kind === "done" ? "bg-[#a3e5b8]" : kind === "now" ? "bg-ink" : cx("border-2 border-dashed", last ? "border-[#f6a6c1]" : "border-[#c9b9fa]");
          const head = (
            <>
              <span aria-hidden className={cx("size-[34px] shrink-0 rounded-full", dot)} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5 text-[15px] leading-5 font-extrabold text-ink">
                  {b.name} · день {Math.max(1, b.days)}
                  {kind === "now" && <span className="rounded-full bg-t2 px-2 py-0.5 text-[10px] font-bold">сейчас</span>}
                </span>
                {kind === "bud" && (
                  <span className="block text-[13px] text-muted">
                    {b.features.some((f) => unlocks.open.has(f)) ? when : `${b.features.map((f) => FEATURE_LABEL[f]).join(", ")} · ${when}`}
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={b.name} className={cx("border-b border-line py-3 last:border-b-0", kind === "bud" && "opacity-80")}>
              {kind === "bud" ? (
                <button type="button" onClick={() => setSheet(b)} aria-label={`${b.name}: ${when}. Что откроется`} className="flex w-full items-start gap-3 text-left">
                  {head}
                  <ChevronRight aria-hidden size={18} className="mt-2 shrink-0 text-muted" />
                </button>
              ) : (
                <div className="flex items-start gap-3">{head}</div>
              )}
              {(kind !== "bud" || b.features.some((f) => unlocks.open.has(f))) && <div className="pl-[46px]">{features(b, kind)}</div>}
            </li>
          );
        })}
      </ol>
      {next && unlocks.showAll && <p className="mt-2 text-center text-[13px] text-muted">Функции уже открыты, а ветка распустится сама.</p>}
      {sheet && <BudSheet branch={sheet} unlocks={unlocks} onClose={() => setSheet(null)} />}
    </section>
  );
}

/** §7.11: a bud is a sheet, not a screen. */
function BudSheet({ branch, unlocks, onClose }: { branch: Branch; unlocks: UnlockState; onClose: () => void }) {
  const left = Math.max(0, branch.days - unlocks.daysWithData);
  const prev = BRANCHES[branch.stage - 1]?.days ?? 0;
  const total = branch.days - prev;
  const have = Math.min(total, Math.max(0, unlocks.daysWithData - prev));
  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <>
          <span className="mb-4 flex justify-center">
            <Bud size={44} />
          </span>
          <span className="block text-center">
            {branch.name}
            {left > 0 ? ` распустится через ${days(left)}` : ""}
          </span>
        </>
      }
      actions={
        <>
          <Link href="/checkin/" onClick={onClose} className={buttonClass("primary", { full: true })}>
            Сделать Минутку
          </Link>
          <Link href="/settings/#s-garden" onClick={onClose} className={buttonClass("ghost", { full: true })}>
            Открыть всё сразу
          </Link>
        </>
      }
    >
      <div className="mt-2 flex flex-col items-center gap-2">
        {have > 0 && (
          <LeafProgress total={total} done={have} label={`${have} из ${total} дней до ветки «${branch.name}»`} className="flex-wrap justify-center" />
        )}
        <p className="text-center type-caption text-muted">
          {left > 0 ? `До ветки осталось ${days(left)} с Минуткой.` : "Ветка уже близко."} Дни не сгорают: пропуск ничего не отнимает.
        </p>
      </div>
      <ul className="mt-4 divide-y divide-line">
        {branch.features.map((f) => (
          <li key={f} className="py-3">
            <p className="type-body-strong text-ink">{FEATURE_LABEL[f]}</p>
            <p className="type-caption text-muted">{FEATURE_HINT[f]}</p>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
