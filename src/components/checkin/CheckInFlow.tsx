"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { emptyCheckIn, type CheckInData } from "@/lib/checkin";
import { db, dayKey, saveCheckIn, type CheckIn } from "@/lib/db";
import { getProfile, type Profile } from "@/lib/settings";
import { btnPrimary, btnSecondary } from "@/components/ui/controls";
import { DropIcon } from "@/components/ui/visuals";
import { Oskin, type OskinStage } from "@/components/brand/Oskin";
import { STAGES, STAGE_AT } from "@/lib/tree";
import { loadUnlocks, type UnlockState } from "@/lib/unlocks";
import { plural } from "@/lib/plural";
import { loadTree } from "@/lib/garden";
import { CheckInWizard } from "./CheckInWizard";
import { TAG_SPHERES, recentCustom, tagLabels, withoutTags, type TagSphere } from "@/lib/tags";
import { weekEcho } from "@/lib/homeExtras";
import { NewAwardChip } from "@/components/tree/NewAwardChip";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "wizard"; profile: Profile; prefill: CheckInData; isEdit: boolean; recent: Record<TagSphere, string[]> }
  | { kind: "done"; isEdit: boolean; stage: number; next: string[]; tags: string[]; echo: string | null; stageUp: boolean; testsOpen: boolean };

/** Strip storage fields so a row can seed the wizard. */
function toData(row: CheckIn): CheckInData {
  const { sleep, food, caffeine, mind, activity, work, rest, note, answered } = row;
  return { sleep, food, caffeine, mind, activity, work, rest, note, ...(answered ? { answered } : {}) };
}

/** /checkin/: full-screen wizard, then a short celebration (+1 капля). */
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
          <p className="text-ink">Не удалось открыть данные на этом устройстве.</p>
          <Link href="/" className={`${btnPrimary} mt-4`}>
            На главную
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
          testsOpen: !!unlocks?.open.has("tests"),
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
    out.push(`До стадии «${STAGES[stage + 1]}»: ${need} ${plural(need, ["капля", "капли", "капель"])}`);
  }
  return out;
}

function Done({
  isEdit,
  stage,
  next,
  tags,
  echo,
  stageUp,
  testsOpen,
}: {
  isEdit: boolean;
  stage: number;
  next: string[];
  tags: string[];
  echo: string | null;
  stageUp: boolean;
  testsOpen: boolean;
}) {
  const oskinStage = Math.max(0, Math.min(4, stage)) as OskinStage;
  return (
    <div className="flex min-h-dvh flex-col bg-steppe px-4 pt-12 pb-[calc(16px+env(safe-area-inset-bottom))] text-center text-[#1B2540]">
      <div className="mx-auto w-full max-w-md flex-1">
        {!isEdit && (
          <p className="inline-flex animate-drop items-center gap-2 rounded-full bg-white px-4 py-2 text-[15px] font-semibold">
            <DropIcon size={20} /> +1 капля
          </p>
        )}
        <div className="relative mx-auto mt-4 flex w-[190px] justify-center">
          <Oskin stage={oskinStage} mood="happy" prop={stageUp ? "arms-up" : "wave"} size={190} animated title={`Өскін: ${STAGES[oskinStage]}`} />
          {!isEdit && <FlyingLeaf crownTop={oskinStage <= 1 ? "48%" : "22%"} />}
        </div>
        <h1 className="mt-4 font-display text-[26px] leading-tight font-bold" role="status">
          {stageUp ? `Новая стадия — «${STAGES[stage]}»!` : isEdit ? "Минутка обновлена" : "Минутка засчитана"}
        </h1>
        {stageUp && (
          <Link href="/tree/" className="mt-2 inline-flex min-h-11 items-center text-[15px] font-semibold text-[#2F4FB0] underline underline-offset-4">
            Посмотреть сад и поделиться
          </Link>
        )}
        <p className="mt-2 text-[17px] text-[#566079]">
          {isEdit ? "Изменения сохранены только на этом устройстве." : "Өскін подрос. Ответы остаются только на этом устройстве."}
        </p>
        {echo && <p className="mt-4 inline-flex rounded-full bg-white px-4 py-2 text-[15px] font-semibold text-[#2F7D4F]">{echo}</p>}
        {tags.length > 0 && (
          <p className="mt-3 text-[15px]" aria-label={`Твой день: ${tags.join(", ")}`}>
            {tags.slice(0, 6).join(" · ")}
            {tags.length > 6 ? ` · +${tags.length - 6}` : ""}
          </p>
        )}
        {!isEdit && (
          <div className="mt-5">
            <NewAwardChip />
          </div>
        )}
        {!isEdit && next.length > 0 && (
          <ul className="mt-6 space-y-2 text-left" aria-label="Что дальше">
            {next.map((t) => (
              <li key={t} className="flex items-start gap-3 rounded-[20px] bg-white px-4 py-3 text-[15px]">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden className="mt-0.5 shrink-0">
                  <path d="M12 22 V13" stroke="#2F7D4F" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M12 14 C6 12 6 5 12 2 C18 5 18 12 12 14Z" fill="#A9D88E" />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mx-auto mt-6 grid w-full max-w-md gap-3">
        <Link href="/" className={btnPrimary}>
          На сегодня
        </Link>
        {!isEdit && testsOpen && (
          <Link href="/test/" className={btnSecondary}>
            Пройти тест фокуса
          </Link>
        )}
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
          <path d="M2 14 C2 6 6 2 14 2 C14 10 10 14 2 14Z" fill="#4FA36A" />
          <path d="M3 13 L11 5" stroke="#2F7D4F" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </span>
    </>
  );
}
