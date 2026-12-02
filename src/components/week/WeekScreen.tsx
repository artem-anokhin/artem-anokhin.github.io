"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, Timer, X } from "lucide-react";
import { SPHERES } from "@/lib/checkin";
import { db, dayKey } from "@/lib/db";
import { minutesByTask } from "@/lib/focusSession";
import { daysUntil, upcomingExams } from "@/lib/exams";
import { MIN_DAYS, computeInsights, pairDays, usableDays, type Insight } from "@/lib/insights";
import { plural } from "@/lib/plural";
import { loadTree } from "@/lib/garden";
import { latestTestByDay } from "@/lib/today";
import type { TreeState } from "@/lib/tree";
import { weeklyReview, type WeeklyReview } from "@/lib/weekly";
import { Badge, Card, LeafProgress, List, Row, SectionHeader, Stat, buttonClass } from "@/components/ui/kit";
import { weekPersona, type Persona } from "@/lib/wrapped";
import { daysBetween, weekTags } from "@/lib/homeExtras";
import { ShareWrapped } from "./ShareWrapped";

type Data = {
  review: WeeklyReview;
  scores: (number | null)[];
  tree: TreeState;
  top: Insight | null;
  usable: number;
  /** Task with the most focus minutes this week (labelled sessions only). */
  topTask: { task: string; minutes: number } | null;
  nextExam: { title: string; days: number } | null;
  persona: Persona;
  weekTop: ReturnType<typeof weekTags>;
  sessionsCount: number;
};

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
const weekday = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return WD[new Date(y!, m! - 1, d!).getDay()]!;
};

/** «Итоги недели»: chapter recap of the last 7 days (docs/DESIGN.md §4). */
export function WeekScreen() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const key = dayKey();
      const [checkins, tests, sessions, habitLogs] = await Promise.all([
        db.checkins.toArray(),
        db.focusTests.toArray(),
        db.sessions.toArray(),
        db.habitLogs.toArray(),
      ]);
      const review = weeklyReview(checkins, tests, sessions, key, habitLogs);
      const byDay = latestTestByDay(tests);
      const pairs = pairDays(checkins, tests);
      const usable = usableDays(pairs);
      const tree = await loadTree();
      const from = review.days[0]!.date;
      const labelled = sessions.filter((s) => s.date >= from && s.date <= key && s.task);
      const topTask = labelled.length ? minutesByTask(labelled)[0]! : null;
      const exam = (await upcomingExams())[0];
      const inWeek = (d: string) => daysBetween(d, key) >= 0 && daysBetween(d, key) < 7;
      const weekSessions = sessions.filter((s) => inWeek(s.date));
      const weekCheckins = checkins.filter((c) => inWeek(c.date));
      if (alive)
        setData({
          review,
          scores: review.days.map((d) => byDay.get(d.date)?.score ?? null),
          tree,
          top: usable >= MIN_DAYS ? (computeInsights(pairs)[0] ?? null) : null,
          usable,
          topTask,
          nextExam: exam ? { title: exam.title, days: daysUntil(exam.date, key) } : null,
          persona: weekPersona(weekSessions, weekCheckins),
          weekTop: weekTags(checkins, key),
          sessionsCount: weekSessions.length,
        });
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="min-h-dvh bg-bg">
      <div className="mx-auto max-w-[480px] px-5 pt-[calc(12px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
        <div className="flex min-h-11 items-center justify-between">
          <p className="type-label-caps text-muted">Глава недели · 7 дней</p>
          <Link href="/insights/" aria-label="Закрыть итоги" className="-mr-2 grid size-11 place-items-center rounded-full text-muted transition-colors active:bg-surface-3">
            <X aria-hidden size={24} />
          </Link>
        </div>
        {!data ? <div aria-busy="true" className="mt-6 h-96 animate-pulse rounded-feature bg-surface-2" /> : <Story data={data} />}
      </div>
    </div>
  );
}

function Story({ data }: { data: Data }) {
  const { review, scores, top, usable, topTask, nextExam } = data;
  const { current: c, scoreDelta } = review;
  const max = Math.max(...scores.map((s) => s ?? 0), 1);
  const bestDate = c.best?.date;
  const DAYS: [string, string, string] = ["день", "дня", "дней"];

  return (
    <div className="mt-1 space-y-8">
      <div className="space-y-4">
        <h1 className="type-display text-ink">Итоги недели</h1>
        <ShareWrapped
          persona={data.persona}
          focusMinutes={c.focusMinutes}
          sessions={data.sessionsCount}
          checkinDays={c.checkinDays}
          bestScore={c.best?.score ?? null}
          tags={data.weekTop}
        />
      </div>

      {/* 1. Average баллы фокуса + 7-day bars */}
      <section aria-labelledby="avg-h">
        <SectionHeader id="avg-h" title={c.avgScore === null ? "Неделя без теста" : "Средние баллы фокуса"} meta={`${scores.filter((x) => x !== null).length} ${plural(scores.filter((x) => x !== null).length, DAYS)}`} />
        <Card>
          {c.avgScore !== null ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="stat type-stat text-ink">{c.avgScore}</span>
              <span className="type-caption font-semibold text-muted">из 100</span>
              {scoreDelta !== null && scoreDelta !== 0 && (
                <Badge className={`ml-auto tabular-nums ${scoreDelta > 0 ? "bg-steppe text-leaf-deep" : "bg-surface-2 text-ink-2"}`}>
                  {scoreDelta > 0 ? "+" : "−"}
                  {Math.abs(scoreDelta)} к прошлой неделе
                </Badge>
              )}
            </div>
          ) : (
            <p className="type-body text-ink-2">Пройди тест реакции хотя бы раз — и здесь появится твой средний результат.</p>
          )}

          <div className="mt-5 flex h-36 items-end gap-2" role="img" aria-label={"Баллы фокуса по дням: " + scores.map((s, i) => `${weekday(review.days[i]!.date)}: ${s ?? "нет теста"}`).join(", ")}>
            {scores.map((s, i) => {
              const d = review.days[i]!;
              const best = d.date === bestDate;
              return (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className={`type-label tabular-nums ${best ? "text-ink" : "font-normal text-muted"}`}>{s ?? ""}</span>
                  <div
                    className={`w-full max-w-9 origin-bottom animate-grow rounded-t-[10px] rounded-b-[4px] ${s === null ? "bg-surface-2" : best ? "bg-leaf-strong" : "bg-leaf"}`}
                    style={{ height: `${s === null ? 6 : Math.max(14, (s / max) * 88)}px`, animationDelay: `${i * 50}ms` }}
                  />
                  <span className={`type-label ${best ? "text-ink" : "font-normal text-muted"}`}>{weekday(d.date)}</span>
                </div>
              );
            })}
          </div>
          {c.best && (
            <p className="mt-4 border-t border-line pt-3 type-caption text-ink-2">
              Лучший день — {weekday(c.best.date)}, <span className="tabular-nums">{c.best.score}</span> {plural(c.best.score, ["балл", "балла", "баллов"])}.
            </p>
          )}
        </Card>
      </section>

      {/* 2. Habits in numbers */}
      <section aria-labelledby="num-h">
        <SectionHeader id="num-h" title="Неделя в цифрах" />
        <div className="grid grid-cols-2 gap-3">
          <Stat tile size="s" value={String(c.checkinDays)} unit={plural(c.checkinDays, DAYS)} caption="с Минуткой" />
          <Stat tile size="s" value={String(c.focusMinutes)} unit="мин" caption="фокуса" />
          <Stat tile size="s" value={c.avgSleep === null ? "—" : String(c.avgSleep).replace(".", ",")} unit="ч" caption="сон в среднем" />
          <Stat tile size="s" value={String(c.habitMarks)} unit={plural(c.habitMarks, ["отметка", "отметки", "отметок"])} caption="привычек" />
        </div>
        {(topTask || nextExam) && (
          <List className="mt-4" aria-label="Учёба">
            {topTask && <Row icon={Timer} iconClass="bg-steppe text-leaf-deep" title={`«${topTask.task}»`} subtitle="больше всего фокуса" value={`${topTask.minutes} мин`} />}
            {nextExam && (
              <Row
                icon={CalendarDays}
                iconClass="bg-s-work-tint text-s-work-ink"
                title={`«${nextExam.title}»`}
                subtitle="ближайшее"
                value={nextExam.days === 0 ? "сегодня" : `через ${nextExam.days} ${plural(nextExam.days, DAYS)}`}
              />
            )}
          </List>
        )}
      </section>

      {/* 3. Strongest link */}
      <section aria-labelledby="top-h">
        <SectionHeader id="top-h" title="Страница недели" meta={top ? SPHERES.find((s) => s.key === top.metric.sphere)?.title : undefined} />
        <Card>
          {top ? (
            <>
              <p className="type-title text-ink">{top.text}</p>
              <Badge className="mt-3 tabular-nums">
                связано · {top.days} {plural(top.days, DAYS)}
              </Badge>
              <p className="mt-3 type-caption text-muted">Это связь в твоих данных, а не причина.</p>
            </>
          ) : (
            <>
              <p className="type-body-strong text-ink">
                Открытия появятся через {MIN_DAYS - usable} {plural(MIN_DAYS - usable, DAYS)}
              </p>
              <p className="mt-1 type-caption text-muted">Нужны дни, где есть и Минутка, и тест.</p>
              <LeafProgress className="mt-3" total={MIN_DAYS} done={usable} label={`${usable} из ${MIN_DAYS} дней`} />
            </>
          )}
        </Card>
      </section>

      <div>
        <Link href="/insights/#experiment" className={buttonClass("primary", { full: true })}>
          Выбрать эксперимент
        </Link>
        <p className="mt-4 text-center type-caption text-muted">Сравнение последних 7 дней с предыдущими 7. Не является медицинской консультацией.</p>
      </div>
    </div>
  );
}
