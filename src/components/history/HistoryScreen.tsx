"use client";

import { TAG_SPHERES, tagLabels } from "@/lib/tags";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { db, type CheckIn, type FocusSession } from "@/lib/db";
import { minutesByTask } from "@/lib/focusSession";
import { plural } from "@/lib/plural";
import { historyDays, type HistoryDay } from "@/lib/today";
import {
  Button,
  Card,
  EmptyState,
  LEAF_PATH,
  List,
  Row,
  SectionHeader,
  buttonClass,
} from "@/components/ui/kit";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | {
      kind: "ready";
      days: HistoryDay[];
      moods: Map<string, number>;
      sessions: FocusSession[];
      tags: Map<string, string[]>;
    };

const shortFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
});
const longFmt = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  weekday: "short",
});

/** "YYYY-MM-DD" → local Date (avoids UTC parsing of ISO dates). */
function parseDay(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

export function HistoryScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [allDays, setAllDays] = useState(false);

  // Returning to a tab left open overnight must show fresh days.
  useEffect(() => {
    const onVisible = () =>
      document.visibilityState === "visible" && setReload((n) => n + 1);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([
      db.checkins.toArray(),
      db.focusTests.toArray(),
      db.sessions.toArray(),
    ])
      .then(([checkins, tests, sessions]) => {
        if (!alive) return;
        const days = historyDays(checkins, tests);
        const from = days[0]!.date;
        setState({
          kind: "ready",
          days,
          moods: moodByDay(checkins),
          tags: new Map(
            checkins.map((c) => [
              c.date,
              TAG_SPHERES.flatMap((sp) => tagLabels(c, sp)),
            ]),
          ),
          sessions: sessions.filter((s) => s.date >= from),
        });
      })
      .catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [reload]);

  if (state.kind === "loading")
    return (
      <div aria-busy className="h-64 animate-pulse rounded-card bg-surface-2" />
    );
  if (state.kind === "error") {
    return (
      <Card>
        <p role="alert" className="type-body text-ink">
          Не удалось загрузить данные. Обнови страницу.
        </p>
      </Card>
    );
  }

  const { days, moods, sessions, tags } = state;
  const scores = days.flatMap((d) => (d.score === null ? [] : [d.score]));
  const chartData = days.map((d) => ({
    label: shortFmt.format(parseDay(d.date)),
    score: d.score,
  }));
  const chartLabel =
    scores.length > 0
      ? `График баллов фокуса за 30 дней: ${scores.length} измерений, от ${Math.min(...scores)} до ${Math.max(...scores)}.`
      : "";
  const tick = {
    fill: "var(--color-muted)",
    fontSize: 13,
    style: { fontVariantNumeric: "tabular-nums" },
  };

  return (
    <div className="space-y-8">
      {scores.length < 2 ? (
        <EmptyState
          title="Пока мало данных"
          text="Пройди тест в разные дни — и здесь появится график."
          action={
            <Link
              href="/test/"
              className={buttonClass("primary", { size: "compact" })}
            >
              Пройти тест
            </Link>
          }
        />
      ) : (
        <section aria-labelledby="chart-title">
          <SectionHeader
            id="chart-title"
            title="Баллы фокуса"
            meta={`${scores.length} ${plural(scores.length, DAYS)}`}
            className="mb-0"
          />
          <p className="-mt-1 mb-3 type-caption text-muted">
            Последний тест каждого дня
          </p>
          <Card>
            <div
              role="img"
              aria-label={`${chartLabel} Значения по дням — в списке ниже.`}
              className="h-[200px]"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  accessibilityLayer={false}
                  data={chartData}
                  margin={{ top: 8, right: 8, bottom: 0, left: -24 }}
                >
                  <CartesianGrid stroke="var(--color-line)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={tick}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    minTickGap={24}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 50, 100]}
                    tick={tick}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    cursor={{ stroke: "var(--color-line-strong)" }}
                    formatter={(v) => [v, "баллы фокуса"]}
                    contentStyle={{
                      borderRadius: 14,
                      border: "none",
                      boxShadow: "0 3px 0 var(--color-line-strong)",
                      background: "var(--color-surface)",
                      color: "var(--color-ink)",
                      fontSize: 14,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="var(--color-leaf-strong)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    dot={{
                      r: 3.5,
                      fill: "var(--color-leaf-strong)",
                      stroke: "var(--color-surface)",
                      strokeWidth: 1.5,
                    }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </section>
      )}

      <MoodPixels days={days} moods={moods} />

      <TaskTotals sessions={sessions} />

      <section aria-labelledby="days-title">
        <SectionHeader
          id="days-title"
          title="Дни"
          meta={`${days.filter((d) => d.checkedIn).length} с Минуткой`}
        />
        <List inset="none" aria-label="Дни">
          {[...days]
            .reverse()
            .slice(0, allDays ? days.length : 7)
            .map((d) => {
              const t = tags.get(d.date) ?? [];
              return (
                <Row
                  key={d.date}
                  leading={<DayLeaf filled={d.checkedIn} />}
                  title={
                    <span className="block first-letter:uppercase">
                      {longFmt.format(parseDay(d.date))}
                    </span>
                  }
                  subtitle={
                    t.length > 0 ? (
                      <span className="block truncate" title={t.join(", ")}>
                        {t.slice(0, 3).join(" · ")}
                        {t.length > 3 ? ` +${t.length - 3}` : ""}
                      </span>
                    ) : d.checkedIn ? (
                      "Минутка"
                    ) : (
                      "без Минутки"
                    )
                  }
                  value={
                    <span
                      className={`type-body-strong tabular-nums ${d.score === null ? "text-muted" : "text-ink"}`}
                      aria-label={
                        d.score === null
                          ? "нет теста"
                          : `${d.score} ${plural(d.score, ["балл", "балла", "баллов"])} фокуса`
                      }
                    >
                      {d.score ?? "—"}
                    </span>
                  }
                />
              );
            })}
        </List>
        {!allDays && days.length > 7 && (
          <Button
            variant="ghost"
            className="mt-1 -ml-3 px-3"
            onClick={() => setAllDays(true)}
          >
            Показать все {days.length} дней
          </Button>
        )}
      </section>
    </div>
  );
}

const DAYS: [string, string, string] = ["день", "дня", "дней"];

/** Brand leaf: filled = day with Минутка, outline = without (never a red mark). */
function DayLeaf({ filled }: { filled: boolean }) {
  return (
    <svg
      viewBox="7 1 10 14"
      width={14}
      height={20}
      role="img"
      aria-label={filled ? "с Минуткой" : "без Минутки"}
      className="shrink-0 overflow-visible"
    >
      <path
        d={LEAF_PATH}
        vectorEffect="non-scaling-stroke"
        style={
          filled
            ? { fill: "var(--color-leaf-strong)" }
            : {
                fill: "none",
                stroke: "var(--color-line-strong)",
                strokeWidth: 1.5,
              }
        }
      />
    </svg>
  );
}

function moodByDay(checkins: CheckIn[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of checkins)
    if (typeof c.mind?.mood === "number") m.set(c.date, c.mind.mood);
  return m;
}

const MOOD_WORDS = [
  "",
  "очень плохое",
  "плохое",
  "среднее",
  "хорошее",
  "отличное",
];
/** Mood 1–5 → share of the mind-sphere color. */
/** Same brand-green density scale as «Календарь фокуса» in stats: brighter mood = deeper green. */
const MOOD_FILL = [
  "",
  "color-mix(in srgb, var(--color-leaf) 20%, var(--color-surface-2))",
  "color-mix(in srgb, var(--color-leaf) 40%, var(--color-surface-2))",
  "color-mix(in srgb, var(--color-leaf) 70%, var(--color-surface-2))",
  "var(--color-leaf-strong)",
  "var(--color-leaf-deep)",
];

/** «Год в пикселях»-style grid: one square per day, colored by mood (Daylio-like). */
function MoodPixels({
  days,
  moods,
}: {
  days: HistoryDay[];
  moods: Map<string, number>;
}) {
  const known = days.filter((d) => moods.has(d.date));
  if (known.length < 3) return null;
  const lead = (parseDay(days[0]!.date).getDay() + 6) % 7; // Monday-first offset
  const avg = known.reduce((a, d) => a + moods.get(d.date)!, 0) / known.length;
  return (
    <section aria-labelledby="mood-title">
      <SectionHeader
        id="mood-title"
        title="Настроение"
        meta={`${known.length} ${plural(known.length, ["день", "дня", "дней"])}`}
        className="mb-0"
      />
      <p className="-mt-1 mb-3 type-caption text-muted">
        За 30 дней · в среднем {MOOD_WORDS[Math.round(avg)]}
      </p>
      <Card>
        <div
          className="grid grid-cols-7 gap-1.5 text-center type-label font-normal text-muted"
          aria-hidden
        >
          {["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <ul
          className="mt-1 grid grid-cols-7 gap-1.5"
          aria-label="Настроение по дням"
        >
          {Array.from({ length: lead }, (_, i) => (
            <li key={`pad${i}`} aria-hidden />
          ))}
          {days.map((d) => {
            const m = moods.get(d.date);
            const label = `${longFmt.format(parseDay(d.date))}: ${m ? `настроение ${MOOD_WORDS[m]}` : "нет отметки"}`;
            return (
              <li key={d.date} className="aspect-square">
                <span
                  role="img"
                  title={label}
                  aria-label={label}
                  className="block size-full rounded-[8px]"
                  style={{
                    background: m ? MOOD_FILL[m] : "transparent",
                    boxShadow: m
                      ? undefined
                      : "inset 0 0 0 1.5px var(--color-line)",
                  }}
                />
              </li>
            );
          })}
        </ul>
        <div
          className="mt-3 flex items-center justify-end gap-1.5 type-caption text-muted"
          aria-hidden
        >
          хуже
          {[1, 2, 3, 4, 5].map((m) => (
            <span
              key={m}
              className="size-3.5 rounded-[4px]"
              style={{ background: MOOD_FILL[m] }}
            />
          ))}
          лучше
        </div>
      </Card>
    </section>
  );
}

/** Тихий заход minutes per task label over the last 30 days. */
function TaskTotals({ sessions }: { sessions: FocusSession[] }) {
  if (sessions.length === 0) return null;
  const rows = minutesByTask(sessions).slice(0, 6);
  const max = rows[0]!.minutes;
  const total = sessions.reduce((a, s) => a + s.minutes, 0);
  return (
    <section aria-labelledby="tasks-title">
      <SectionHeader
        id="tasks-title"
        title="Фокус по задачам"
        meta={`${String(Math.round((total / 60) * 10) / 10).replace(".", ",")} ч`}
      />
      <Card>
        <ul className="space-y-4">
          {rows.map((r) => (
            <li key={r.task}>
              <div className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1 truncate type-body-strong text-ink">
                  {r.task}
                </span>
                <span className="shrink-0 type-caption text-muted tabular-nums">
                  {r.minutes} мин · {r.count}{" "}
                  {plural(r.count, ["заход", "захода", "заходов"])}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-surface-2" aria-hidden>
                <div
                  className="h-full rounded-full bg-leaf"
                  style={{ width: `${Math.max(4, (r.minutes / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
