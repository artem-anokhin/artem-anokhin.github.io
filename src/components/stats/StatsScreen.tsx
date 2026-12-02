"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { db, dayKey, type CheckIn, type DayKey } from "@/lib/db";
import { TagsCard } from "./TagsCard";
import { Card, SectionHeader } from "@/components/ui/kit";
import { MIN_DAYS } from "@/lib/insights";
import { plural } from "@/lib/plural";
import { focusCalendar, hourBins, level, scoreTrend, sleepVsScore, weeklyMinutes } from "@/lib/stats";

type Data = {
  totalMin: number;
  sessions: number;
  tests: number;
  checkins: number;
  weeks: ReturnType<typeof weeklyMinutes>;
  cal: ReturnType<typeof focusCalendar>;
  trend: ReturnType<typeof scoreTrend>;
  hours: ReturnType<typeof hourBins>;
  sleep: ReturnType<typeof sleepVsScore>;
  recentCheckins: CheckIn[];
};

const LEAF = "var(--color-leaf)";
const LEAF_STRONG = "var(--color-leaf-strong)";
const LEAF_DEEP = "var(--color-leaf-deep)";
const GRID = "var(--color-line)";
const tick = { fill: "var(--color-muted)", fontSize: 13, style: { fontVariantNumeric: "tabular-nums" } };
const dShort = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
const dLong = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", weekday: "short" });
const parse = (k: DayKey) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
/** Heatmap steps: empty → light leaf → leaf → deepest green (theme-aware via tokens). */
const HEAT = [
  "var(--color-surface-2)",
  "color-mix(in srgb, var(--color-leaf) 35%, var(--color-surface-2))",
  "color-mix(in srgb, var(--color-leaf) 70%, var(--color-surface-2))",
  "var(--color-leaf-strong)",
  "var(--color-leaf-deep)",
];

/** Shared tooltip: surface card with text in ink tokens (never series colour). */
function Tip({ active, payload, label, fmt }: { active?: boolean; payload?: { value?: number; name?: string; payload?: Record<string, unknown> }[]; label?: string; fmt: (p: { value?: number; name?: string; payload?: Record<string, unknown> }[], label?: string) => React.ReactNode }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-field bg-surface px-3 py-2 type-caption text-ink tabular-nums e2">{fmt(payload, label)}</div>;
}

/** One chart section: SectionHeader (+ day count on the right), caption, white Card. */
function Section({ id, title, meta, sub, children }: { id: string; title: string; meta?: string; sub?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <SectionHeader id={id} title={title} meta={meta} className={sub ? "mb-0" : undefined} />
      {sub && <p className="-mt-1 mb-3 type-caption text-muted">{sub}</p>}
      <Card>{children}</Card>
    </section>
  );
}

/** «Статистика»: focus calendar, weekly minutes, score trend, study hours, sleep vs score. */
export function StatsScreen() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([db.sessions.toArray(), db.focusTests.toArray(), db.checkins.toArray()])
      .then(([sessions, tests, checkins]) => {
        if (!alive) return;
        setData({
          totalMin: sessions.reduce((a, s) => a + s.minutes, 0),
          sessions: sessions.length,
          tests: tests.length,
          checkins: checkins.length,
          weeks: weeklyMinutes(sessions),
          cal: focusCalendar(sessions),
          trend: scoreTrend(tests),
          hours: hourBins(sessions),
          sleep: sleepVsScore(checkins, tests),
          recentCheckins: checkins.filter((c) => c.date >= dayKey(new Date(Date.now() - 30 * 86_400_000))),
        });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed)
    return (
      <Card>
        <p role="alert" className="type-body text-ink">
          Не удалось загрузить данные. Обнови страницу.
        </p>
      </Card>
    );
  if (!data) return <div aria-busy="true" className="h-96 animate-pulse rounded-card bg-surface-2" />;
  const { totalMin, sessions, tests, checkins, weeks, cal, trend, hours, sleep } = data;
  const hoursTotal = Math.round((totalMin / 60) * 10) / 10;
  const peak = [...hours].sort((a, b) => b.minutes - a.minutes)[0]!;
  const scored = trend.filter((t) => t.score !== null);
  const DAYS3: [string, string, string] = ["день", "дня", "дней"];

  return (
    <div className="space-y-8">
      {/* 1. Headline tiles (§5.13): plain surface tiles, numbers in `stat-s`. */}
      <dl className="grid grid-cols-2 gap-3">
        {(
          [
            [String(hoursTotal).replace(".", ","), "ч", "фокуса всего"],
            [String(sessions), plural(sessions, ["заход", "захода", "заходов"]), "тихих заходов"],
            [String(checkins), plural(checkins, DAYS3), "с Минуткой"],
            [String(tests), plural(tests, ["тест", "теста", "тестов"]), "реакции"],
          ] as const
        ).map(([v, u, l]) => (
          <div key={l} className="flex flex-col-reverse rounded-card bg-surface p-4 e1">
            <dt className="mt-1 type-caption text-muted">{l}</dt>
            <dd className="flex items-baseline gap-1 text-ink">
              <span className="type-stat-s">{v}</span>
              <span className="type-caption font-semibold text-muted">{u}</span>
            </dd>
          </div>
        ))}
      </dl>

      {/* 2. Calendar heatmap */}
      <Section id="st-cal" title="Календарь фокуса" meta="12 недель" sub="Каждый квадрат — день, цвет — минуты тихих заходов">
        <div className="flex gap-2">
          <div className="grid grid-rows-7 gap-1 type-label font-normal text-muted" aria-hidden>
            {["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((d, i) => (
              <span key={i} className="flex h-full items-center">
                {d}
              </span>
            ))}
          </div>
          <div className="grid flex-1 grid-flow-col grid-cols-12 grid-rows-7 gap-1" role="img" aria-label={`Календарь фокуса за 12 недель: ${cal.flat().filter((c) => (c.minutes ?? 0) > 0).length} дней с тихими заходами.`}>
            {cal.flat().map((c) => (
              <span
                key={c.date}
                title={c.minutes === null ? undefined : `${dLong.format(parse(c.date))}: ${c.minutes} мин`}
                className="aspect-square rounded-[5px]"
                style={{ background: c.minutes === null ? "transparent" : HEAT[level(c.minutes)] }}
              />
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end gap-1.5 type-caption text-muted" aria-hidden>
          меньше
          {HEAT.map((h, i) => (
            <span key={i} className="size-3 rounded-[3px]" style={{ background: h }} />
          ))}
          больше
        </div>
      </Section>

      {/* 3. Weekly minutes */}
      <Section id="st-weeks" title="Минуты фокуса" meta="8 недель" sub="Сколько минут тихих заходов за каждую неделю">
        <div className="h-[180px]" role="img" aria-label={`Минуты фокуса по неделям: ${weeks.map((w) => w.minutes).join(", ")}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart accessibilityLayer={false} data={weeks.map((w, i) => ({ ...w, label: dShort.format(parse(w.start)), last: i === weeks.length - 1 }))} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={1} />
              <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: "var(--color-surface-2)" }} content={<Tip fmt={(p, l) => <><b>{p[0]?.value} мин</b> · неделя с {l}</>} />} />
              <Bar dataKey="minutes" radius={[8, 8, 3, 3]} maxBarSize={28} isAnimationActive={false}>
                {weeks.map((_, i) => (
                  <Cell key={i} fill={i === weeks.length - 1 ? LEAF_STRONG : LEAF} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      {/* 4. Score trend */}
      <Section id="st-trend" title="Баллы фокуса" meta={`${scored.length} ${plural(scored.length, DAYS3)}`} sub="Точки — тест дня, линия — среднее за 7 дней">
        {scored.length < 3 ? (
          <p className="type-body text-muted">Пройди тест хотя бы в 3 разных дня, и здесь появится тренд.</p>
        ) : (
          <>
            <div className="h-[200px]" role="img" aria-label={`Баллы фокуса за 30 дней: ${scored.length} тестов, от ${Math.min(...scored.map((s) => s.score!))} до ${Math.max(...scored.map((s) => s.score!))}.`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart accessibilityLayer={false} data={trend.map((t) => ({ ...t, label: dShort.format(parse(t.date)) }))} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={tick} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ stroke: "var(--color-line-strong)" }}
                    content={
                      <Tip
                        fmt={(p, l) => (
                          <>
                            <div className="text-muted">{l}</div>
                            {p.map((x) => (x.value == null ? null : <div key={x.name}>{x.name}: <b>{x.value}</b></div>))}
                          </>
                        )}
                      />
                    }
                  />
                  <Line name="Тест дня" type="monotone" dataKey="score" stroke="none" dot={{ r: 4, fill: LEAF, stroke: "var(--color-surface)", strokeWidth: 2 }} activeDot={{ r: 6, fill: LEAF_STRONG }} isAnimationActive={false} connectNulls={false} />
                  <Line name="Среднее за 7 дней" type="monotone" dataKey="avg7" stroke={LEAF_DEEP} strokeWidth={3} strokeLinecap="round" dot={false} isAnimationActive={false} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex gap-4 type-caption text-muted" aria-hidden>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-leaf" /> тест дня
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[3px] w-4 rounded-full bg-leaf-deep" /> среднее за 7 дней
              </span>
            </div>
          </>
        )}
      </Section>

      {/* 5. When you study */}
      <Section id="st-hours" title="Когда ты занимаешься" sub={peak.minutes > 0 ? `Чаще всего — ${peak.from}:00–${peak.from + 2}:00` : "Пока нет тихих заходов"}>
        {sessions < 3 ? (
          <p className="type-body text-muted">Заверши хотя бы 3 тихих захода в разное время — здесь появится твой ритм.</p>
        ) : (
          <div className="h-[150px]" role="img" aria-label={`Минуты тихих заходов по времени начала: ${hours.map((h) => `${h.from}–${h.from + 2} ч: ${h.minutes}`).join(", ")}.`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart accessibilityLayer={false} data={hours.map((h) => ({ ...h, label: `${h.from}` }))} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
                <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval={1} />
                <YAxis hide />
                <Tooltip cursor={{ fill: "var(--color-surface-2)" }} content={<Tip fmt={(p, l) => <>{l}:00–{Number(l) + 2}:00 · <b>{p[0]?.value} мин</b></>} />} />
                <Bar dataKey="minutes" radius={[8, 8, 3, 3]} isAnimationActive={false}>
                  {hours.map((h, i) => (
                    <Cell key={i} fill={h.from === peak.from ? LEAF_STRONG : LEAF} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Section>

      {/* 6. Sleep vs score */}
      <Section id="st-sleep" title="Сон и баллы фокуса" meta={`${sleep.length} ${plural(sleep.length, DAYS3)}`} sub="Каждая точка — день с Минуткой и тестом">
        {sleep.length < MIN_DAYS ? (
          <p className="type-body text-muted">Нужно хотя бы {MIN_DAYS} дней с Минуткой и тестом.</p>
        ) : (
          <>
            <div className="h-[200px]" role="img" aria-label={`Точечный график: часы сна и баллы фокуса за ${sleep.length} дней.`}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart accessibilityLayer={false} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke={GRID} />
                  <XAxis type="number" dataKey="sleep" name="Сон" unit=" ч" domain={["dataMin - 0.5", "dataMax + 0.5"]} tick={tick} tickLine={false} axisLine={false} tickFormatter={(v: number) => String(Math.round(v))} />
                  <YAxis type="number" dataKey="score" name="Баллы фокуса" domain={[0, 100]} ticks={[0, 50, 100]} tick={tick} tickLine={false} axisLine={false} />
                  <ZAxis range={[70, 70]} />
                  <Tooltip
                    cursor={{ stroke: GRID }}
                    content={<Tip fmt={(p) => <>{dShort.format(parse(String(p[0]?.payload?.date)))} · сон <b>{String(p[0]?.payload?.sleep).replace(".", ",")} ч</b> · баллы <b>{String(p[0]?.payload?.score)}</b></>} />}
                  />
                  <Scatter data={sleep} fill={LEAF_STRONG} fillOpacity={0.85} stroke="var(--color-surface)" strokeWidth={2} isAnimationActive={false} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 type-caption text-muted">Если точки идут вверх вправо, баллы фокуса у тебя чаще были выше после долгого сна. Это связь, а не причина.</p>
          </>
        )}
      </Section>

      {/* 7. What the days were filled with (check-in tags, 30 days) */}
      <TagsCard rows={data.recentCheckins} />

      <details className="group rounded-card bg-surface px-4 e1">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between type-body-strong text-accent-text">
          Показать данные таблицей
          <ChevronDown aria-hidden size={20} className="text-muted transition-transform group-open:rotate-180" />
        </summary>
        <table className="mb-3 w-full text-left type-caption text-ink">
          <caption className="sr-only">Минуты фокуса по неделям</caption>
          <thead className="text-muted">
            <tr>
              <th className="py-1 font-medium">Неделя с</th>
              <th className="py-1 text-right font-medium">Минут</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start} className="border-t border-line">
                <td className="py-2">{dShort.format(parse(w.start))}</td>
                <td className="py-2 text-right tabular-nums">{w.minutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
