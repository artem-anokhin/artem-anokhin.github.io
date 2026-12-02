"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, HeartHandshake, LifeBuoy, Settings, Sparkles, Timer } from "lucide-react";
import { Oskin, STAGE_NAMES, type OskinStage } from "@/components/brand/Oskin";
import { CrisisCard } from "@/components/CrisisCard";
import { HabitsToday } from "@/components/habits/HabitsToday";
import { Badge, Bud, BudTile, Button, Card, FeatureCard, LeafProgress, List, Row, SectionHeader, Sheet, Stat, buttonClass } from "@/components/ui/kit";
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
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, getSeenBranch, loadUnlocks, markBranchSeen, type FeatureId, type UnlockState } from "@/lib/unlocks";
import { activeHabits } from "@/lib/habits";
import { ExamsCard } from "./ExamsCard";
import { GoalPeek } from "./GoalPeek";
import { Memory } from "./HomeExtras";
import { WeekLeafRow } from "./Leaves";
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

/** «Сегодня» (APP-DESIGN §7.2–7.3): one hero, one primary action, then at most a few calm sections. */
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
    <div className="stagger">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="type-label-caps text-muted">
            {weekdayFmt.format(now)} · {dateFmt.format(now)}
          </p>
          <h1 className="mt-1 type-display text-ink">{greeting(now.getHours())}</h1>
          {sub && <p className="mt-2 type-caption text-muted">{sub}</p>}
        </div>
        <Link href="/settings/" aria-label="Настройки" className="-mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors active:bg-surface-3 md:hidden">
          <Settings aria-hidden size={24} strokeWidth={2} />
        </Link>
      </header>

      {failed ? (
        <Card as="section" className="mt-5">
          <p role="alert" className="type-body text-ink">
            Не удалось открыть данные на этом устройстве.
          </p>
          <Button className="mt-4" full onClick={() => setReload((n) => n + 1)}>
            Попробовать ещё раз
          </Button>
        </Card>
      ) : !data ? (
        <div aria-busy="true" className="mt-5 h-[184px] animate-pulse rounded-feature bg-steppe" />
      ) : (
        <Loaded data={data} onChange={() => setReload((n) => n + 1)} />
      )}

      <QuietHelp recipe={!!data?.unlocks.open.has("recipe")} />

      {celebrate != null && <NewBranch branch={celebrate} onDone={closeBranch} />}
    </div>
  );
}

/** Hero card (§7.2 п.2): Өскін 112 in front of a 128 disc on a hill, the leaf count on the right. */
function Hero({ data }: { data: Data }) {
  const { unlocks, today } = data;
  const stage = Math.min(4, unlocks.branch) as OskinStage;
  const path = leafPath(unlocks);
  // Until the first Открытие the leaves count towards it; afterwards they show the current week.
  const toFirst = path.rest === "до первого открытия";
  const days = unlocks.daysWithData;
  const seed = stage === 0;
  return (
    <FeatureCard tone="steppe" className="mt-5 h-[184px] !p-0" aria-labelledby="hero-h">
      {/* Disc centre at ~60% of Өскін's height; day peach, night apricot moon (--scene-disc). */}
      <span aria-hidden className="absolute bottom-1 left-[76px] size-32 -translate-x-1/2 rounded-full bg-disc" />
      <svg aria-hidden viewBox="0 0 360 48" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 22 Q80 6 170 16 T360 26 V48 H0Z" style={{ fill: "var(--scene-hill-1)" }} />
      </svg>
      <div className={`absolute left-[76px] -translate-x-1/2 ${seed ? "bottom-0" : "bottom-2"}`}>
        <div style={seed ? { transform: "scale(1.6)", transformOrigin: "50% 96%" } : undefined}>
          <Oskin stage={stage} mood={heroMood(!!today, data.away)} size={112} noGround={!seed} animated title={`Өскін, ${STAGE_NAMES[stage].toLowerCase()}`} className="block" />
        </div>
      </div>
      <div className="relative flex h-full pl-[156px]">
        <div className="flex min-w-0 flex-1 flex-col justify-center py-5 pr-5">
          <h2 id="hero-h" className="sr-only">
            Твой Өскін
          </h2>
          {toFirst ? (
            <>
              <Stat value={path.filled} unit={`из ${path.total} дней`} />
              <p className="mt-1 type-caption text-ink-2">до первого открытия</p>
              <LeafProgress
                size="s"
                total={path.total}
                done={path.filled}
                today={!today && path.filled < path.total ? path.filled : undefined}
                label={`${path.filled} из ${path.total} листьев`}
                className="mt-3"
              />
            </>
          ) : (
            <>
              <Stat value={days} caption={`${plural(days, DAYS)} с Минуткой`} />
              <div className="mt-3">
                <WeekLeafRow days={data.leaves} />
              </div>
            </>
          )}
        </div>
      </div>
    </FeatureCard>
  );
}

function Loaded({ data, onChange }: { data: Data; onChange: () => void }) {
  const { today, score, unlocks, focusToday } = data;
  const [budOpen, setBudOpen] = useState(false);
  const open = (f: FeatureId) => unlocks.open.has(f);
  const testsDone = score !== null || data.brainToday;
  // The one locked feature worth showing: the headline of the next branch.
  const nextFeature = unlocks.next && !unlocks.showAll ? unlocks.next.branch.features[0]! : null;
  // The start week is for a new garden; a garden with more days than the start (demo data) skips it.
  const start = data.start && unlocks.daysWithData <= data.start.day ? data.start : null;
  const quick = (open("focus") && !start) || open("recipe");

  return (
    <>
      <Hero data={data} />

      {/* One primary action */}
      {!today ? (
        <Link href="/checkin/" className={`${buttonClass("primary", { full: true })} mt-4`}>
          Минутка · 1 мин
        </Link>
      ) : (
        <>
          <Card className="mt-4 flex items-center gap-3 !py-3 !pr-2 !pl-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-steppe text-leaf-deep">
              <Check size={22} strokeWidth={2.5} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block type-body-strong text-ink">Сегодня отмечено</span>
              {data.echo && <span className="block truncate type-caption text-muted">{data.echo}</span>}
            </span>
            <Link href="/checkin/" className={buttonClass("ghost")} aria-label="Изменить Минутку">
              Изменить
            </Link>
          </Card>
          {open("tests") && !testsDone && (
            <Link href="/test/" className={`${buttonClass("primary", { full: true })} mt-4`}>
              Тест реакции · 90 секунд
            </Link>
          )}
        </>
      )}

      {start && (
        <div className="mt-8">
          <StartWeek {...start} checkin={!!today} test={testsDone} focus={focusToday} testsOpen={open("tests")} />
        </div>
      )}

      {open("insights") && <Discovery insight={data.insight} usable={data.usable} />}

      {open("habits") && data.habitsTotal > 0 && (
        <div className="mt-8">
          <HabitsToday onChange={onChange} />
        </div>
      )}

      {quick && (
        <List className="mt-8" aria-label="Быстрые действия">
          {open("focus") && !start && (
            <Row
              href="/focus/"
              icon={Timer}
              iconClass="bg-s-work-tint text-s-work-ink"
              title="Тихий заход"
              subtitle={focusToday ? `Сегодня ${focusToday} мин` : "5 · 10 · 15 · 25 минут"}
              chevron
            />
          )}
          {open("recipe") && <Row href="/recipe/" icon={HeartHandshake} iconClass="bg-apricot-soft text-apricot-ink" title="Рецепт плохого дня" subtitle="Что помогало тебе раньше" chevron />}
        </List>
      )}

      {nextFeature && unlocks.next && (
        <>
          <BudTile
            className="mt-4"
            title={FEATURE_LABEL[nextFeature]}
            hint={`Распустится через ${unlocks.next.daysLeft} ${plural(unlocks.next.daysLeft, DAYS)} Минутки`}
            onClick={() => setBudOpen(true)}
          />
          <BudSheet open={budOpen} onClose={() => setBudOpen(false)} feature={nextFeature} daysLeft={unlocks.next.daysLeft} days={unlocks.daysWithData} />
        </>
      )}

      {data.hasExams && (
        <div className="mt-8">
          <ExamsCard onChange={onChange} />
        </div>
      )}
      {open("goals") && <GoalPeek />}
      {today && <Tip data={today} />}
      {data.memory && <Memory {...data.memory} />}
    </>
  );
}

/** Bud sheet (§7.11): what the locked feature is and how many Минутки are left. */
function BudSheet({ open, onClose, feature, daysLeft, days }: { open: boolean; onClose: () => void; feature: FeatureId; daysLeft: number; days: number }) {
  const branch = BRANCHES.find((b) => b.features.includes(feature))!;
  const prev = BRANCHES[Math.max(0, branch.stage - 1)]!;
  const span = Math.max(1, branch.days - prev.days);
  const done = Math.max(0, Math.min(span, days - prev.days));
  const label = FEATURE_LABEL[feature];
  const verb = /[иы]$/.test(label) ? "распустятся" : "распустится";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${label} ${verb} через ${daysLeft} ${plural(daysLeft, DAYS)}`}
      actions={
        <>
          <Link href="/checkin/" className={buttonClass("primary", { full: true })}>
            Сделать Минутку
          </Link>
          <Link href="/settings/" className={buttonClass("ghost", { full: true })}>
            Открыть всё сразу
          </Link>
        </>
      }
    >
      <div className="flex justify-center pt-2 pb-4">
        <Bud size={48} />
      </div>
      <p>{FEATURE_HINT[feature]}.</p>
      <LeafProgress total={span} done={done} className="mt-4" label={`${done} из ${span} дней до ветки «${branch.name}»`} />
    </Sheet>
  );
}

/** «Открытие недели»: the strongest association, with day count and a source. Teaser until there is data. */
function Discovery({ insight, usable }: { insight: Insight | null; usable: number }) {
  if (!insight) {
    const left = Math.max(0, MIN_DAYS - usable);
    return (
      <List className="mt-8">
        <Row
          href="/insights/"
          icon={Sparkles}
          iconClass="bg-soft text-accent-text"
          title="Открытия копятся"
          subtitle={left > 0 ? `Ещё ${left} ${plural(left, DAYS)} с Минуткой и тестом реакции` : "Явных связей пока нет — это нормально"}
          chevron
        />
      </List>
    );
  }
  const tipKey = insight.metric.experiment?.tip;
  const tip = tipKey ? TIPS[tipKey] : undefined;
  const card = METRIC_CARD[insight.metric.key];
  return (
    <section aria-labelledby="disc-h" className="mt-8">
      <SectionHeader id="disc-h" title="Открытие недели" action={{ label: "Все", href: "/insights/" }} />
      <Card>
        <Badge>
          связано · {insight.days} {plural(insight.days, DAYS)}
        </Badge>
        <p className="mt-2 line-clamp-3 type-title text-ink">{insight.text}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <Link href="/insights/" className={buttonClass("secondary", { size: "compact" })}>
            Начать эксперимент
          </Link>
          {tip ? (
            <a href={tip.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center type-caption text-muted">
              Источник: {tip.source}
              <span className="sr-only"> (откроется в новой вкладке)</span>
            </a>
          ) : (
            card && (
              <a href={cardHref(card)} className="inline-flex min-h-11 items-center type-caption text-muted">
                Что говорят исследования
              </a>
            )
          )}
        </div>
      </Card>
    </section>
  );
}

/** Tomorrow's tip after today's Минутка: one sourced general advice. */
function Tip({ data }: { data: CheckInData }) {
  const key = pickTip(data);
  const tip = TIPS[key];
  return (
    <section aria-labelledby="tip-h" className="mt-8">
      <SectionHeader id="tip-h" title="Совет на завтра" />
      <Card>
        <Badge>общий совет</Badge>
        <h3 className="mt-2 type-body-strong text-ink">{tip.title}</h3>
        <p className="mt-1 type-body text-ink-2">{tip.text}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4">
          <a href={cardHref(TIP_CARD[key])} className={`${buttonClass("ghost")} -ml-3`}>
            Подробнее
          </a>
          <a href={tip.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center type-caption text-muted underline underline-offset-2">
            Источник: {tip.source}
            <span className="sr-only"> (откроется в новой вкладке)</span>
          </a>
        </div>
        <p className="type-caption text-muted">Не является медицинской консультацией</p>
      </Card>
    </section>
  );
}

/** «Мне сейчас тяжело»: always available, opens the crisis/help card in place. */
function QuietHelp({ recipe }: { recipe: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-8">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`${buttonClass("ghost")} mx-auto flex`}>
        <LifeBuoy aria-hidden size={20} strokeWidth={2} />
        Мне сейчас тяжело
      </button>
      {open && (
        <div className="mt-2 grid gap-3">
          {recipe && (
            <List>
              <Row href="/recipe/" icon={HeartHandshake} iconClass="bg-apricot-soft text-apricot-ink" title="Мой рецепт плохого дня" subtitle="Что помогало тебе раньше" chevron />
            </List>
          )}
          <CrisisCard />
        </div>
      )}
    </div>
  );
}
