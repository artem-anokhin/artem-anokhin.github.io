"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { HeartHandshake, LifeBuoy, Mic, Sparkles } from "lucide-react";
import { STAGE_NAMES } from "@/components/brand/Oskin";
import { Orb } from "@/components/brand/Orb";
import { CrisisCard } from "@/components/CrisisCard";
import { HabitsToday } from "@/components/habits/HabitsToday";
import { Badge, Bud, BudTile, Button, Card, LeafProgress, List, Row, SectionHeader, Sheet, buttonClass } from "@/components/ui/kit";
import type { CheckInData } from "@/lib/checkin";
import { db, dayKey, type CheckIn } from "@/lib/db";
import { daysUntil, upcomingExams } from "@/lib/exams";
import { awayDays, greeting, memory, todayTags, weekEcho, weekLeaves, type LeafDay } from "@/lib/homeExtras";
import { experimentDay } from "@/lib/insights";
import { MIN_DAYS, pairDays, topInsights, usableDays, type Insight } from "@/lib/insights";
import { TIP_CARD, cardHref } from "@/lib/libraryLinks";
import { plural } from "@/lib/plural";
import { getExperiment, getProfile } from "@/lib/settings";
import { getStart, startDay, type StartInfo } from "@/lib/start";
import { TIPS } from "@/lib/tips";
import { latestTestByDay, pickTip } from "@/lib/today";
import { BRANCHES, FEATURE_HINT, FEATURE_LABEL, getSeenBranch, loadUnlocks, markBranchSeen, type FeatureId, type UnlockState } from "@/lib/unlocks";
import { activeHabits } from "@/lib/habits";
import { ExamsCard } from "./ExamsCard";
import { GoalPeek } from "./GoalPeek";
import { Memory } from "./HomeExtras";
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
  /** Running experiment of the week: tip title and day 1–7. */
  experiment: { title: string; day: number } | null;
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
      const exp = await getExperiment().catch(() => null);
      const expDay = exp ? experimentDay(exp.start, key) : 0;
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
        experiment: exp && expDay <= 7 ? { title: TIPS[exp.tip as keyof typeof TIPS]?.title ?? "эксперимент", day: expDay } : null,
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
          <p className="text-[13px] leading-4 font-bold text-muted first-letter:uppercase">
            {weekdayFmt.format(now)}, {dateFmt.format(now)}
          </p>
          <h1 className="mt-0.5 type-display text-ink">{greeting(now.getHours())}</h1>
          {sub && <p className="mt-2 type-caption text-muted">{sub}</p>}
        </div>
        {data && (
          <Link href="/tree/" className="inline-flex h-9 shrink-0 items-center rounded-full bg-t2 px-3.5 text-[13px] font-bold text-ink">
            {STAGE_NAMES[Math.min(4, data.unlocks.branch)]} · {data.unlocks.daysWithData} дн.
          </Link>
        )}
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
        <div aria-busy="true" className="mt-4 h-[184px] animate-pulse rounded-card bg-surface" />
      ) : (
        <Loaded data={data} onChange={() => setReload((n) => n + 1)} />
      )}

      <QuietHelp recipe={!!data?.unlocks.open.has("recipe")} />

      {celebrate != null && <NewBranch branch={celebrate} onDone={closeBranch} />}
    </div>
  );
}

const dowFmt = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });

/** Seven days: weekday, date and a green dot for a day with Минутка; today is the dark tile. */
function WeekStrip({ days }: { days: LeafDay[] }) {
  const done = days.filter((d) => d.checkin).length;
  return (
    <ol aria-label={`Неделя: ${done} из 7 дней с Минуткой`} className="mt-4 grid grid-cols-7 gap-[5px]">
      {days.map((d) => {
        const date = new Date(`${d.date}T12:00:00`);
        const dow = dowFmt.format(date).replace(".", "");
        return (
          <li key={d.date} className={`flex flex-col items-center rounded-2xl py-2 ${d.today ? "bg-dark text-white" : "glass !rounded-2xl"}`}>
            <span className={`text-[10px] leading-3 font-bold first-letter:uppercase ${d.today ? "text-dark-muted" : "text-muted"}`}>{dow}</span>
            <b className="text-[15px] leading-5 font-extrabold">{date.getDate()}</b>
            <span aria-hidden className={`mt-[3px] size-1.5 rounded-full ${d.checkin ? "bg-leaf" : ""}`} />
          </li>
        );
      })}
    </ol>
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
      <WeekStrip days={data.leaves} />

      {/* One primary action: the dark Минутка card */}
      {!today ? (
        <Link href="/checkin/" className="card-dark pressable mt-3 block p-5">
          <span className="eyebrow block !text-dark-accent">Минутка · 1 мин</span>
          <span className="mt-1.5 block text-[20px] leading-6 font-extrabold tracking-[-0.01em]">Как прошёл день?</span>
          <span className={`${buttonClass("light", { full: true })} mt-3.5`}>Отметить</span>
        </Link>
      ) : (
        <>
          <div className="card-dark mt-3 flex items-center gap-3 py-3 pr-2 pl-5">
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] leading-[22px] font-extrabold">Сегодня отмечено</span>
              {data.echo && <span className="block truncate type-caption text-dark-muted">{data.echo}</span>}
            </span>
            <Link href="/checkin/" className="btn btn-compact btn-night" aria-label="Изменить Минутку">
              Изменить
            </Link>
          </div>
          {open("tests") && !testsDone && (
            <Link href="/test/" className={`${buttonClass("primary", { full: true })} mt-4`}>
              Тест реакции · 90 секунд
            </Link>
          )}
        </>
      )}

      <Link href="/say/" className="glass pressable mt-3 flex items-center gap-2.5 !rounded-full py-2 pr-2 pl-2.5 text-muted">
        <Orb size={34} />
        <span className="flex-1 text-[14px] font-semibold">Скажи, что на уме…</span>
        <span className="grid size-9 place-items-center rounded-full bg-ink text-on-ink">
          <Mic aria-label="Голос" size={18} strokeWidth={2.2} />
        </span>
      </Link>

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

      {open("focus") && !start && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Tile href="/focus/" tone="bg-t1" title="Тихий заход" sub={focusToday ? `Сегодня ${focusToday} мин` : "5–50 минут"} />
          {open("breathe") && <Tile href="/breathe/" tone="bg-t2" title="Дыхание 4–6" sub="1–5 минут" />}
        </div>
      )}

      {data.experiment && (
        <Link href="/insights/" className="glass pressable mt-3 flex items-center gap-3 p-4">
          <span className="min-w-0 flex-1">
            <span className="block type-body-strong text-ink">Эксперимент: {data.experiment.title}</span>
            <span className="block text-[13px] text-muted">день {data.experiment.day} из 7</span>
          </span>
          <span aria-hidden className="h-2 w-[90px] shrink-0 rounded bg-surface-2">
            <span className="block h-2 rounded bg-leaf" style={{ width: `${(data.experiment.day / 7) * 100}%` }} />
          </span>
        </Link>
      )}

      {quick && open("recipe") && (
        <List className="mt-8" aria-label="Быстрые действия">
          <Row href="/recipe/" icon={HeartHandshake} iconClass="bg-t3 text-apricot-ink" title="Рецепт плохого дня" subtitle="Что помогало тебе раньше" chevron />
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
      <List className="mt-3">
        <Row
          href="/insights/"
          icon={Sparkles}
          iconClass="bg-t5 text-accent-text"
          title="Открытия копятся"
          subtitle={left > 0 ? `Ещё ${left} ${plural(left, DAYS)} с Минуткой и тестом реакции` : "Явных связей пока нет — это нормально"}
          chevron
        />
      </List>
    );
  }
  return (
    <Link href="/insights/" className="glass pressable mt-3 block !bg-t5 p-4 text-ink">
      <span className="eyebrow block">Новое открытие</span>
      <span className="mt-1.5 block line-clamp-3 type-body-strong">{insight.text}</span>
      <span className="mt-1 block text-[13px] text-muted">
        связано · по {insight.days} {plural(insight.days, DAYS)} · смотреть →
      </span>
    </Link>
  );
}

/** Small tinted tile (Тихий заход, Дыхание). */
function Tile({ href, tone, title, sub }: { href: string; tone: string; title: string; sub: string }) {
  return (
    <Link href={href} className={`pressable block rounded-card p-4 text-ink ${tone}`}>
      <span className="block type-body-strong">{title}</span>
      <span className="block text-[13px] text-muted">{sub}</span>
    </Link>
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
