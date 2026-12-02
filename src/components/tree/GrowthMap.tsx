"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Oskin, type OskinStage } from "@/components/brand/Oskin";
import { Bud, BudTile, Card, LEAF_PATH, LeafProgress, SectionHeader, Sheet, buttonClass } from "@/components/ui/kit";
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

/** Node on the branch (20 px): filled leaf = passed, leaf in a steppe ring = now, bud = later. */
function Node({ kind }: { kind: NodeKind }) {
  if (kind === "bud") return <Bud size={15} />;
  const leaf = (
    <svg viewBox="7 1 10 14" width={kind === "now" ? 14 : 15} height={kind === "now" ? 19 : 20} aria-hidden className="overflow-visible">
      <path
        d={LEAF_PATH}
        style={{ fill: kind === "done" ? "var(--color-leaf-strong)" : "var(--color-surface)", stroke: "var(--color-leaf-strong)", strokeWidth: 2 }}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
  return kind === "now" ? <span className="grid size-7 shrink-0 place-items-center rounded-full bg-steppe">{leaf}</span> : leaf;
}

/** «Карта роста»: one vertical branch. Nothing here can be lost; locked parts are buds that open a sheet. */
export function GrowthMap({ unlocks }: { unlocks: UnlockState }) {
  const [sheet, setSheet] = useState<Branch | null>(null);
  const [expanded, setExpanded] = useState(false);

  const kindOf = (b: Branch): NodeKind => (b.stage < unlocks.branch ? "done" : b.stage === unlocks.branch ? "now" : "bud");
  const passed = BRANCHES.filter((b) => kindOf(b) === "done");
  const collapse = passed.length > 0 && !expanded;
  const rows = collapse ? BRANCHES.filter((b) => kindOf(b) !== "done") : BRANCHES;
  const next = unlocks.next;

  const features = (b: Branch, kind: NodeKind) => {
    const open = b.features.filter((f) => unlocks.open.has(f));
    if (kind === "bud" && open.length === 0) return <p className="pb-2 type-caption text-muted">{b.features.map((f) => FEATURE_LABEL[f]).join(" · ")}</p>;
    return (
      <p className="-mt-2 flex flex-wrap items-center gap-x-1.5 pb-1 type-label" aria-label={`Открыто: ${b.name}`}>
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

  // Connector below a node: solid when the next node is reached, dashed ahead.
  const connector = (reached: boolean) => (
    <span
      aria-hidden
      className={cx("absolute top-7 -bottom-7 left-[8.5px] w-0 border-l-[3px]", reached ? "border-leaf-strong" : "border-dashed border-line-strong")}
    />
  );

  return (
    <section aria-labelledby="map-title">
      <SectionHeader id="map-title" title="Карта роста" />
      <Card className="py-2">
        <ol>
          {collapse && (
            <li className="relative">
              {connector(true)}
              <button
                type="button"
                aria-expanded={false}
                onClick={() => setExpanded(true)}
                className="relative flex min-h-14 w-full items-center gap-3 rounded-field pb-2 text-left active:bg-surface-3"
              >
                <span className="grid w-5 shrink-0 place-items-center bg-surface py-1">
                  <Node kind="done" />
                </span>
                <Oskin stage={passed[passed.length - 1]!.stage as OskinStage} size={40} noGround />
                <span className="min-w-0 flex-1">
                  <span className="block type-body-strong text-ink">
                    Пройдено: {passed.length} {plural(passed.length, ["ветка", "ветки", "веток"])}
                  </span>
                  <span className="block type-caption text-muted">{passed.map((b) => b.name).join(" · ")}</span>
                </span>
                <ChevronDown aria-hidden size={20} className="shrink-0 text-muted" />
              </button>
            </li>
          )}
          {rows.map((b, i) => {
            const kind = kindOf(b);
            const left = b.days - unlocks.daysWithData;
            const when = kind === "bud" ? (b.stage === unlocks.branch + 1 ? `через ${days(left)}` : `с ~${b.days}-го дня`) : kind === "now" ? "ты здесь" : "открыто";
            const after = rows[i + 1];
            const head = (
              <>
                <span className="grid w-5 shrink-0 place-items-center bg-surface py-1">
                  <Node kind={kind} />
                </span>
                <Oskin stage={b.stage as OskinStage} mood={kind === "bud" ? "sleepy" : "calm"} size={40} noGround className={kind === "bud" ? "opacity-60" : undefined} />
                <span className="min-w-0 flex-1">
                  <span className="block type-body-strong text-ink">{b.name}</span>
                  <span className={cx("block type-caption", kind === "now" ? "font-semibold text-leaf-deep" : "text-muted")}>{when}</span>
                </span>
              </>
            );
            return (
              <li key={b.name} className="relative">
                {after && connector(kindOf(after) !== "bud")}
                {kind === "bud" ? (
                  <button
                    type="button"
                    onClick={() => setSheet(b)}
                    aria-label={`${b.name}: ${when}. Что откроется`}
                    className="relative flex min-h-14 w-full items-center gap-3 rounded-field text-left active:bg-surface-3"
                  >
                    {head}
                    <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />
                  </button>
                ) : (
                  <div className="relative flex min-h-14 items-center gap-3">{head}</div>
                )}
                <div className="relative pl-[84px]">{features(b, kind)}</div>
              </li>
            );
          })}
        </ol>
      </Card>
      {next && (
        <BudTile
          className="mt-4"
          title={`Следующая ветка — ${next.branch.name}`}
          hint={unlocks.showAll ? "Функции уже открыты, а ветка распустится сама" : `через ${days(next.daysLeft)} с Минуткой`}
          onClick={() => setSheet(next.branch)}
        />
      )}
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
