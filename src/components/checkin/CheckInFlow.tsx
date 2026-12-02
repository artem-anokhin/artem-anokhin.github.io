"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { emptyCheckIn, type CheckInData } from "@/lib/checkin";
import { db, dayKey, saveCheckIn, type CheckIn } from "@/lib/db";
import { getProfile, type Profile } from "@/lib/settings";
import { Card, buttonClass } from "@/components/ui/kit";
import { DawnScene, type OskinStage } from "@/components/brand/Oskin";
import { WeekLeafRow } from "@/components/home/Leaves";
import { STAGES, STAGE_AT } from "@/lib/tree";
import { loadUnlocks, type UnlockState } from "@/lib/unlocks";
import { plural } from "@/lib/plural";
import { loadTree } from "@/lib/garden";
import { CheckInWizard } from "./CheckInWizard";
import { TAG_SPHERES, recentCustom, tagLabels, withoutTags, type TagSphere } from "@/lib/tags";
import { leafPath, weekEcho, weekLeaves, type LeafDay } from "@/lib/homeExtras";
import { NewAwardChip } from "@/components/tree/NewAwardChip";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "wizard"; profile: Profile; prefill: CheckInData; isEdit: boolean; recent: Record<TagSphere, string[]> }
  | { kind: "done"; isEdit: boolean; stage: number; next: string[]; tags: string[]; echo: string | null; stageUp: boolean; leaves: LeafDay[]; progress: Progress };

/** Where the week stands after this Минутка: the eyebrow and the line under the leaves. */
type Progress = { eyebrow: string; line: string };

const DAYS: [string, string, string] = ["день", "дня", "дней"];

function progressOf(unlocks: UnlockState | null, next: string[]): Progress {
  if (!unlocks) return { eyebrow: "Минутка", line: next[0] ?? "" };
  const path = leafPath(unlocks);
  if (path.rest === "до первого открытия") {
    const left = path.total - path.filled;
    return {
      eyebrow: `День ${path.filled} из ${path.total}`,
      line: left > 0 ? `До первого открытия — ${left} ${plural(left, DAYS)}` : "Первое открытие уже ждёт тебя",
    };
  }
  const days = unlocks.daysWithData;
  return { eyebrow: `${days}-й день с Минуткой`, line: next[0] ?? "Все ветки открыты" };
}

/** Strip storage fields so a row can seed the wizard. */
function toData(row: CheckIn): CheckInData {
  const { sleep, food, caffeine, mind, activity, work, rest, note, answered } = row;
  return { sleep, food, caffeine, mind, activity, work, rest, note, ...(answered ? { answered } : {}) };
}

/** /checkin/: full-screen wizard, then a short celebration (+1 лист). */
export function CheckInFlow() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    (async () => {
      const profile = await getProfile();
      if (!profile) return; // AppShell redirects to onboarding
      const today = (await db.checkins.get(dayKey())) ?? null;
      // Prefill from the latest previous day (minus the private note); carried values start "not answered".
      const last = today ?? (await db.checkins.orderBy("date").last()) ?? null;
      const prefill = today ? toData(today) : last ? { ...withoutTags(toData(last)), note: "", answered: [] } : emptyCheckIn();
      const recent = recentCustom((await db.checkins.orderBy("date").reverse().limit(60).toArray()).map(toData));
      if (alive) setState({ kind: "wizard", profile, prefill, isEdit: !!today, recent });
    })().catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, []);

  if (state.kind === "loading") return <div aria-busy="true" className="min-h-dvh bg-bg" />;
  if (state.kind === "error") {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="type-body text-ink">Не удалось открыть данные на этом устройстве.</p>
          <Link href="/" className={`${buttonClass("primary")} mt-4`}>
            На сегодня
          </Link>
        </div>
      </div>
    );
  }
  if (state.kind === "done") return <Done {...state} />;

  return (
    <CheckInWizard
      initial={state.prefill}
      mode={state.profile.mode}
      recent={state.recent}
      onSave={async (data) => {
        const before = await loadTree().catch(() => null);
        const row = await saveCheckIn(data);
        if (!row) {
          // Consent is gone (e.g. data deleted in another tab): back to onboarding.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/welcome/");
          return;
        }
        const tree = await loadTree().catch(() => null);
        const unlocks = await loadUnlocks().catch(() => null);
        const next = whatsNext(tree?.stage ?? 0, tree?.drops ?? 0, unlocks);
        const all = await db.checkins.toArray().catch(() => []);
        setState({
          kind: "done",
          isEdit: state.isEdit,
          stage: tree?.stage ?? 0,
          next,
          tags: TAG_SPHERES.flatMap((s) => tagLabels(row, s)),
          stageUp: !!before && !!tree && tree.stage > before.stage,
          echo: weekEcho(row, all),
          leaves: weekLeaves(all, dayKey()),
          progress: progressOf(unlocks, next),
        });
      }}
    />
  );
}

/** «Что дальше»: the next small milestones, so tomorrow has a reason (no streak pressure). */
function whatsNext(stage: number, drops: number, unlocks: UnlockState | null): string[] {
  const out: string[] = [];
  if (unlocks?.next && unlocks.next.daysLeft > 0) {
    const { branch, daysLeft } = unlocks.next;
    out.push(`Ветка «${branch.name}» распустится через ${daysLeft} ${plural(daysLeft, ["день", "дня", "дней"])} с Минуткой`);
  }
  const nextAt = STAGE_AT[stage + 1];
  if (nextAt !== undefined) {
    const need = nextAt - drops;
    out.push(`До стадии «${STAGES[stage + 1]}»: ${need} ${plural(need, ["лист", "листа", "листьев"])}`);
  }
  return out;
}

/** Минутка finish (§7.5): a full-screen moment on --bg with the dawn scene and the week's leaves. */
function Done({
  isEdit,
  stage,
  tags,
  echo,
  stageUp,
  leaves,
  progress,
}: {
  isEdit: boolean;
  stage: number;
  next: string[];
  tags: string[];
  echo: string | null;
  stageUp: boolean;
  leaves: LeafDay[];
  progress: Progress;
}) {
  const oskinStage = Math.max(0, Math.min(4, stage)) as OskinStage;
  const title = stageUp ? `Новая стадия — «${STAGES[stage]}»` : isEdit ? "Минутка обновлена" : "Готово. Лист есть";
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <div className="mx-auto w-full max-w-[480px] flex-1 pt-12">
        <div className="relative">
          <DawnScene stage={oskinStage} mood="happy" prop="arms-up" height={240} heroScale={oskinStage === 0 ? 1.6 : 1} title={`Өскін: ${STAGES[oskinStage]}`} />
          {!isEdit && <FlyingLeaf crownTop={oskinStage <= 1 ? "58%" : "30%"} />}
        </div>
        <div className="px-5">
          <p className="mt-6 text-center type-label-caps text-leaf-deep">{isEdit ? "Изменения сохранены" : progress.eyebrow}</p>
          <h1 className="mt-2 text-center type-display text-balance" role="status">
            {title}
          </h1>
          <Card className="mt-4">
            <div className="flex justify-center">
              <WeekLeafRow days={leaves} size="m" />
            </div>
            {progress.line && <p className="mt-3 text-center type-caption text-muted">{progress.line}</p>}
          </Card>
          {(tags.length > 0 || echo) && (
            <Card as="section" className="mt-3" aria-labelledby="day-h">
              <h2 id="day-h" className="type-body-strong text-ink">
                Твой день
              </h2>
              {tags.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label={`Твой день: ${tags.join(", ")}`}>
                  {tags.slice(0, 6).map((t) => (
                    <li key={t} className="inline-flex h-9 items-center rounded-full bg-surface-2 px-3.5 text-[14px] leading-[18px] font-semibold text-ink-2">
                      {t}
                    </li>
                  ))}
                  {tags.length > 6 && <li className="inline-flex h-9 items-center px-1 type-caption text-muted">+{tags.length - 6}</li>}
                </ul>
              )}
              {echo && <p className="mt-3 type-caption text-muted">{echo}</p>}
            </Card>
          )}
          {!isEdit && (
            <div className="mt-4 flex justify-center">
              <NewAwardChip />
            </div>
          )}
          <p className="mt-4 text-center type-caption text-muted">Ответы хранятся только на этом устройстве.</p>
        </div>
      </div>
      <div className="sticky bottom-0 bg-bg">
        <div className="mx-auto grid w-full max-w-[480px] gap-2 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
          <Link href="/" className={buttonClass("primary", { full: true })}>
            На главную
          </Link>
          {stageUp ? (
            <Link href="/tree/" className={buttonClass("ghost", { full: true })}>
              Посмотреть сад
            </Link>
          ) : (
            <Link href="/focus/" className={buttonClass("ghost", { full: true })}>
              Тихий заход на 25 минут
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

const LEAF_FLY_CSS = `
.leaf-fly { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .leaf-fly { display: block; animation: leaf-fly 1100ms cubic-bezier(0.33, 1, 0.68, 1) 250ms both; }
}
@keyframes leaf-fly {
  0% { opacity: 0; transform: translate(-120px, 150px) rotate(-70deg) scale(0.9); }
  15% { opacity: 1; }
  55% { transform: translate(-50px, -10px) rotate(-10deg) scale(1); }
  85% { opacity: 1; transform: translate(0, 0) rotate(20deg) scale(0.8); }
  100% { opacity: 0; transform: translate(0, 0) rotate(20deg) scale(0.3); }
}`;

/** Check-in finish: one small leaf drifts into Өскін's crown (hidden with reduced motion). */
function FlyingLeaf({ crownTop }: { crownTop: string }) {
  return (
    <>
      <style>{LEAF_FLY_CSS}</style>
      <span aria-hidden className="leaf-fly pointer-events-none absolute left-1/2 -ml-2" style={{ top: crownTop }}>
        <svg width="16" height="16" viewBox="0 0 16 16">
          <path d="M2 14 C2 6 6 2 14 2 C14 10 10 14 2 14Z" style={{ fill: "var(--color-leaf)" }} />
          <path d="M3 13 L11 5" style={{ stroke: "var(--color-leaf-deep)" }} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </span>
    </>
  );
}
