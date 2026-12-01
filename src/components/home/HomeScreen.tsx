"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronRight, Lightbulb, Settings, Sparkles, Timer } from "lucide-react";
import { Oskin, STAGE_NAMES, type OskinStage } from "@/components/brand/Oskin";
import { CrisisCard } from "@/components/CrisisCard";
import { HabitsToday } from "@/components/habits/HabitsToday";
import { btnPrimary } from "@/components/ui/controls";
import type { CheckInData } from "@/lib/checkin";
import { db, dayKey, type CheckIn } from "@/lib/db";
import { daysUntil, upcomingExams } from "@/lib/exams";
import { awayDays, greeting, heroMood, leafPath, memory, todayTags, weekEcho, weekLeaves, type LeafDay } from "@/lib/homeExtras";
import { MIN_DAYS, pairDays, topInsights, usableDays, type Insight } from "@/lib/insights";
import { METRIC_CARD, TIP_CARD, cardHref } from "@/lib/libraryLinks";
import { plural } from "@/lib/plural";
import { getProfile } from "@/lib/settings";
import { getStart, startDay, type StartInfo } from "@/lib/start";
import { TIPS } from "@/lib/tips";
import { latestTestByDay, pickTip } from "@/lib/today";
import { FEATURE_LABEL, getSeenBranch, loadUnlocks, markBranchSeen, type FeatureId, type UnlockState } from "@/lib/unlocks";
import { activeHabits } from "@/lib/habits";
import { ExamsCard } from "./ExamsCard";
import { GoalPeek } from "./GoalPeek";
import { Memory } from "./HomeExtras";
import { LeafPathRow, WeekLeaves } from "./Leaves";
import { NewBranch } from "./NewBranch";
import { StartWeek } from "./StartWeek";

type Data = {
  today: CheckIn | null;
  score: number | null;
  unlocks: UnlockState;
  /** Paired days (Минутка + test) for Открытия, and the strongest one. */
  usable: number;
  insight: Insight | null;
  focusToday: number;
  brainToday: boolean;
  habitsTotal: number;
  /** Nearest exam within a week, for the line under the greeting. */
  exam: { title: string; days: number } | null;
  hasExams: boolean;
  /** First 7 days after consent: the personal start plan. */
  start: { info: StartInfo; day: number } | null;
  /** Days away (≥3) before today, for a guilt-free welcome back. */
  away: number | null;
  leaves: LeafDay[];
  /** Short echo of today's Минутка: a repeating tag, else today's tags. */
  echo: string | null;
  memory: ReturnType<typeof memory>;
};

const weekdayFmt = new Intl.DateTimeFormat("ru-RU", { weekday: "long" });
const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
const DAYS: [string, string, string] = ["день", "дня", "дней"];

/** One calm line under the greeting: welcome back, a close exam, or nothing. */
export function subline(d: Pick<Data, "exam"> & { away?: number | null }): string | null {
  if (d.away) return "С возвращением! Начнём с малого — одна Минутка.";
  if (d.exam) {
    const { title, days } = d.exam;
    if (days === 0) return `Сегодня «${title}». Удачи!`;
    if (days === 1) return `Завтра «${title}»`;
    return `До «${title}» ${days} ${plural(days, DAYS)}`;
  }
  return null;
}

/** «Сегодня»: Өскін + путь из листьев, one primary action, what's next, then the week. */
export function HomeScreen() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [celebrate, setCelebrate] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const profile = await getProfile();
      if (!profile) return; // AppShell redirects to onboarding
      const key = dayKey();
      const [checkins, tests, sessions, unlocks, seen, habits, exams] = await Promise.all([
        db.checkins.toArray(),
        db.focusTests.toArray(),
        db.sessions.toArray(),
        loadUnlocks(),
        getSeenBranch().catch(() => Infinity),
        activeHabits().catch(() => []),
        upcomingExams().catch(() => []),
      ]);
      const info = await getStart().catch(() => null);
      const day = startDay(profile.consentAt, key);
      const notes = await db.notes.toArray().catch(() => []);
      const brainToday = (await db.brainTests.where("date").equals(key).count().catch(() => 0)) > 0;
      const activity = [...checkins, ...tests, ...sessions].map((r) => r.date);
      const today = checkins.find((c) => c.date === key) ?? null;
      const pairs = pairDays(checkins, tests);
      const usable = usableDays(pairs);
      const next = exams[0];
      const examDays = next ? daysUntil(next.date, key) : Infinity;
      if (!alive) return;
      setData({
        today,
        score: latestTestByDay(tests).get(key)?.score ?? null,
        unlocks,
        usable,
        insight: usable >= MIN_DAYS ? (topInsights(pairs, 1)[0] ?? null) : null,
        focusToday: sessions.filter((s) => s.date === key).reduce((a, s) => a + s.minutes, 0),
        brainToday,
        habitsTotal: habits.length,
        exam: next && examDays <= 7 ? { title: next.title, days: examDays } : null,
        hasExams: exams.length > 0,
        start: info && day ? { info, day } : null,
        away: awayDays(activity, key),
        leaves: weekLeaves(checkins, key),
        echo: today ? (weekEcho(today, checkins) ?? (todayTags(today).join(" · ") || null)) : null,
        memory: memory(notes, checkins, key, (t) => dayKey(new Date(t))),
      });
      if (unlocks.branch > seen) setCelebrate(unlocks.branch);
    })().catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [reload]);

  // A tab left open past midnight must show the new day.
  useEffect(() => {
    let loadedFor = dayKey();
    const onVisible = () => {
      if (document.visibilityState === "visible" && dayKey() !== loadedFor) {
        loadedFor = dayKey();
        setReload((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const closeBranch = useCallback(() => {
    if (celebrate != null) void markBranchSeen(celebrate).catch(() => {});
    setCelebrate(null);
  }, [celebrate]);

  const now = new Date();
  const sub = data ? subline(data) : null;

  return (
    <div className="stagger space-y-4">
      <header className="flex items-start justify-between gap-3 pt-2">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.07em] text-muted uppercase">
            {weekdayFmt.format(now)} · {dateFmt.format(now)}
          </p>
          <h1 className="mt-1 font-display text-[28px] leading-tight font-bold text-ink">{greeting(now.getHours())}</h1>
          {sub && <p className="mt-1 text-[15px] text-muted">{sub}</p>}
        </div>
        <Link href="/settings/" aria-label="Настройки" className="pressable grid size-11 shrink-0 place-items-center text-muted md:hidden">
          <Settings aria-hidden size={22} />
        </Link>
      </header>

      {failed ? (
        <section role="alert" className="rounded-[22px] bg-surface p-5">
          <p className="text-ink">Не удалось открыть данные на этом устройстве.</p>
          <button type="button" className={`${btnPrimary} btn-lip mt-4`} onClick={() => setReload((n) => n + 1)}>
            Попробовать ещё раз
          </button>
        </section>
      ) : !data ? (
        <div aria-busy="true" className="h-[360px] animate-pulse rounded-[24px] bg-steppe" />
      ) : (
        <Loaded data={data} onChange={() => setReload((n) => n + 1)} />
      )}

      <QuietHelp recipe={!!data?.unlocks.open.has("recipe")} />

      {celebrate != null && <NewBranch branch={celebrate} onDone={closeBranch} />}
    </div>
  );
}

function Loaded({ data, onChange }: { data: Data; onChange: () => void }) {
  const { today, score, unlocks, focusToday } = data;
  const stage = Math.min(4, unlocks.branch) as OskinStage;
  const path = leafPath(unlocks);
  const open = (f: FeatureId) => unlocks.open.has(f);
  const testsDone = score !== null || data.brainToday;
  // The one locked feature worth showing: the headline of the next branch.
  const bud = unlocks.next && !unlocks.showAll ? { label: FEATURE_LABEL[unlocks.next.branch.features[0]!], days: unlocks.next.daysLeft } : null;

  return (
    <>
      {/* Hero: Өскін at today's stage on the steppe, with the leaf path */}
      <section aria-labelledby="hero-stage" className="grid grid-cols-[112px_1fr] items-center gap-3 rounded-[24px] bg-steppe py-3 pr-4 pl-2">
        <div className="relative">
          <span aria-hidden className="absolute bottom-5 left-1/2 size-[78px] -translate-x-1/2 rounded-full bg-apricot-soft" />
          <Oskin stage={stage} mood={heroMood(!!today, data.away)} size={112} animated className="relative" title={`Өскін, ${STAGE_NAMES[stage].toLowerCase()}`} />
        </div>
        <div className="min-w-0">
          <p id="hero-stage" className="text-[12px] font-semibold tracking-[0.07em] text-leaf-deep uppercase">
            {STAGE_NAMES[stage]}
          </p>
          <p className="mt-1 text-[16px] leading-snug text-ink">
            <b className="font-semibold">{path.lead}</b> {path.rest}
          </p>
          <div className="mt-2">
            <LeafPathRow path={path} />
          </div>
        </div>
      </section>

      {/* One primary action */}
      {!today ? (
        <Link href="/checkin/" className={`${btnPrimary} btn-lip w-full`}>
          Минутка · 1 мин
        </Link>
      ) : (
        <>
          <Link href="/checkin/" className="pressable flex min-h-[64px] items-center gap-3 rounded-[20px] bg-surface px-4 py-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-leaf text-white">
              <Check size={18} strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold text-ink">Минутка готова</span>
              <span className="block truncate text-[13px] text-muted">{data.echo ?? "Изменить ответы"}</span>
            </span>
            <ChevronRight aria-hidden size={18} className="shrink-0 text-chevron" />
          </Link>
          {open("tests") && !testsDone && (
            <Link href="/test/" className={`${btnPrimary} btn-lip w-full`}>
              Тест реакции · 90 секунд
            </Link>
          )}
        </>
      )}

      {/* What's next: an open tile and the next bud */}
      {(open("focus") || bud) && (
        <nav aria-label="Дальше" className="space-y-2.5">
          {open("focus") && (
            <Link href="/focus/" className="pressable flex min-h-[60px] items-center gap-3 rounded-[20px] bg-surface px-4 py-3">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-soft text-accent">
                <Timer size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold text-ink">Тихий заход</span>
                <span className="block text-[13px] text-muted">{focusToday ? `Сегодня ${focusToday} мин` : "5 · 10 · 15 · 25 минут"}</span>
              </span>
              <ChevronRight aria-hidden size={18} className="shrink-0 text-chevron" />
            </Link>
          )}
          {bud && (
            <Link href="/tree/" className="pressable flex min-h-[60px] items-center gap-3 rounded-[20px] border-[1.5px] border-dashed border-[#9FC79A] px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold text-ink">{bud.label}</span>
                <span className="block text-[13px] text-muted">
                  распустится через {bud.days} {plural(bud.days, DAYS)}
                </span>
              </span>
              <Bud />
            </Link>
          )}
        </nav>
      )}

      {open("insights") && <Discovery insight={data.insight} usable={data.usable} />}

      <section aria-labelledby="week-h" className="rounded-[20px] bg-surface px-4 pt-3 pb-3.5">
        <h2 id="week-h" className="pb-2 text-[12px] font-semibold tracking-[0.07em] text-muted uppercase">
          Неделя
        </h2>
        <WeekLeaves days={data.leaves} />
      </section>

      {/* Below: only what is relevant today */}
      {data.start && <StartWeek {...data.start} checkin={!!today} test={testsDone} focus={focusToday} testsOpen={data.unlocks.open.has("tests")} />}
      {data.hasExams && <ExamsCard onChange={onChange} />}
      {open("habits") && data.habitsTotal > 0 && <HabitsToday onChange={onChange} />}
      {open("goals") && <GoalPeek />}
      {today && <Tip data={today} />}
      {data.memory && <Memory {...data.memory} />}
    </>
  );
}

/** Locked feature = a bud (leaf-drop), never a padlock. */
function Bud() {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden className="shrink-0">
      <path d="M12 22 V13" stroke="var(--color-leaf-deep)" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M12 14 C6 12 6 5 12 2 C18 5 18 12 12 14Z" fill="#A9D88E" />
    </svg>
  );
}

/** «Открытие недели»: the strongest association, with day count and a source. Teaser until there is data. */
function Discovery({ insight, usable }: { insight: Insight | null; usable: number }) {
  if (!insight) {
    const left = Math.max(0, MIN_DAYS - usable);
    return (
      <Link href="/insights/" className="pressable flex items-center gap-3 rounded-[20px] bg-soft px-4 py-3.5">
        <Sparkles aria-hidden size={20} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold text-ink">Открытия копятся</span>
          <span className="block text-[13px] text-muted">
            {left > 0 ? `Ещё ${left} ${plural(left, DAYS)} с Минуткой и тестом реакции` : "Явных связей пока нет — это нормально"}
          </span>
        </span>
        <ChevronRight aria-hidden size={18} className="shrink-0 text-chevron" />
      </Link>
    );
  }
  const tipKey = insight.metric.experiment?.tip;
  const tip = tipKey ? TIPS[tipKey] : undefined;
  const card = METRIC_CARD[insight.metric.key];
  return (
    <section aria-labelledby="disc-h" className="rounded-[20px] bg-soft p-4">
      <h2 id="disc-h" className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.07em] text-accent uppercase">
        <Sparkles aria-hidden size={14} /> Открытие недели
      </h2>
      <p className="mt-1.5 text-[17px] leading-snug text-ink">{insight.text}</p>
      <p className="mt-1 text-[13px] text-muted">
        связано · {insight.days} {plural(insight.days, DAYS)} твоих данных
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        <Link href="/insights/" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-link">
          Все открытия
        </Link>
        {tip ? (
          <a href={tip.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[13px] text-muted underline">
            Источник: {tip.source}
            <span className="sr-only"> (откроется в новой вкладке)</span>
          </a>
        ) : (
          card && (
            <a href={cardHref(card)} className="inline-flex min-h-11 items-center text-[13px] text-muted underline">
              Что говорят исследования
            </a>
          )
        )}
      </div>
    </section>
  );
}

function Tip({ data }: { data: CheckInData }) {
  const key = pickTip(data);
  const tip = TIPS[key];
  return (
    <section aria-labelledby="tip-h" className="rounded-[20px] bg-apricot-soft p-4">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.07em] text-muted uppercase">
        <Lightbulb aria-hidden size={14} /> Совет на завтра · общий совет
      </p>
      <h2 id="tip-h" className="mt-1.5 text-[17px] font-semibold text-ink">
        {tip.title}
      </h2>
      <p className="mt-1 text-[15px] leading-relaxed text-ink">{tip.text}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        <a href={cardHref(TIP_CARD[key])} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-link">
          Подробнее
        </a>
        <a href={tip.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[13px] text-muted underline">
          Источник: {tip.source}
          <span className="sr-only"> (откроется в новой вкладке)</span>
        </a>
      </div>
      <p className="text-[12px] text-muted">Не является медицинской консультацией</p>
    </section>
  );
}

/** «Мне сейчас тяжело»: always available, opens the crisis/help card in place. */
function QuietHelp({ recipe }: { recipe: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="pt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="mx-auto flex min-h-11 items-center px-3 text-[15px] text-link underline underline-offset-4"
      >
        Мне сейчас тяжело
      </button>
      {open && (
        <div className="mt-2 grid gap-2">
          {recipe && (
            <Link href="/recipe/" className="pressable block rounded-[20px] bg-steppe p-4 text-[15px] font-semibold text-leaf-deep">
              Мой рецепт плохого дня — что помогало тебе раньше ›
            </Link>
          )}
          <CrisisCard />
        </div>
      )}
    </div>
  );
}
