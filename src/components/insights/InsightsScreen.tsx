"use client";

import { tagEffects, type TagEffect } from "@/lib/tags";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { db, dayKey } from "@/lib/db";
import {
  EXPERIMENT_DAYS,
  MIN_DAYS,
  computeInsights,
  experimentDay,
  experimentResult,
  pairDays,
  pickExperiment,
  splitMeans,
  usableDays,
  type SplitMeans,
  type ExperimentResult,
  type Insight,
} from "@/lib/insights";
import { endExperiment, getExperiment, startExperiment, type Experiment } from "@/lib/settings";
import { plural } from "@/lib/plural";
import { TIPS, type TipKey } from "@/lib/tips";
import { METRIC_CARD, cardHref } from "@/lib/libraryLinks";
import { Badge, Button, Card, EmptyState, LeafProgress, List, Row, SectionHeader, buttonClass } from "@/components/ui/kit";
import { Oskin } from "@/components/brand/Oskin";
import { latestTestByDay } from "@/lib/today";
import { SPHERE_STYLE } from "@/lib/spheres";
import { aiEnabled, explainInsight } from "@/lib/ai/client";
import { SPHERES, type SphereKey } from "@/lib/checkin";
import { ChevronLeft, Clock, ExternalLink, Timer } from "lucide-react";
import { MIN_GAP, timeOfDay, type TimeOfDay } from "@/lib/timeOfDay";
import { FEELS, feelByLength, isFeel } from "@/lib/focusSession";

const LIMITS_URL = "https://www.frontiersin.org/journals/digital-health/articles/10.3389/fdgth.2020.00003/full";

type Ready = {
  kind: "ready";
  days: number;
  insights: Insight[];
  candidate: Insight | null;
  experiment: Experiment | null;
  result: ExperimentResult | null;
  today: string;
  splits: Record<string, SplitMeans | null>;
  /** Баллы фокуса for each of the last 7 days (oldest → today), null = no test. */
  week: (number | null)[];
  tod: TimeOfDay | null;
  fit: ReturnType<typeof feelByLength>;
  /** Distinct days with a rated session. */
  fitDays: number;
  /** Check-in tags with the biggest score difference (≥7 usable days). */
  tagFx: TagEffect[];
};
type State = { kind: "loading" } | { kind: "error" } | Ready;

const DAYS: [string, string, string] = ["день", "дня", "дней"];
const DAYS_GEN: [string, string, string] = ["дню", "дням", "дням"];
const POINTS: [string, string, string] = ["балл", "балла", "баллов"];

function ExperimentCard({
  state,
  onStart,
  onEnd,
  busy,
}: {
  state: Ready;
  onStart: () => void;
  onEnd: () => void;
  busy: boolean;
}) {
  const { experiment, candidate, result, today } = state;
  const tipKey = (experiment?.tip ?? candidate?.metric.experiment?.tip) as TipKey | undefined;
  const tip = tipKey && Object.hasOwn(TIPS, tipKey) ? TIPS[tipKey] : undefined;
  if (!tip && !experiment) return null;
  const day = experiment ? experimentDay(experiment.start, today) : 0;
  const finished = experiment !== null && day > EXPERIMENT_DAYS;

  const shown = Math.min(day, EXPERIMENT_DAYS);
  const left = EXPERIMENT_DAYS - shown;
  const start = experiment ? new Date(`${experiment.start}T12:00:00`) : null;
  const dow = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });

  return (
    <section id="experiment" className="scroll-mt-4 space-y-3" aria-labelledby="exp-title">
      <div>
        <div className="flex items-center justify-between">
          <p className="eyebrow">Эксперимент недели</p>
          {experiment && !finished && <span className="text-[13px] font-bold text-muted">День {shown} из {EXPERIMENT_DAYS}</span>}
        </div>
        <h2 id="exp-title" className="mt-1 type-display text-ink">
          {tip?.title ?? "Эксперимент"}
        </h2>
        {tip && <p className="mt-1 text-[14px] font-semibold text-muted">{tip.text}</p>}
      </div>

      {experiment && start && !finished && (
        <Card className="!p-4">
          <ol className="grid grid-cols-7 gap-1.5" aria-label={`Ход эксперимента: день ${shown} из ${EXPERIMENT_DAYS}`}>
            {Array.from({ length: EXPERIMENT_DAYS }, (_, n) => {
              const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + n);
              const cls = n + 1 < shown ? "bg-[#a3e5b8]" : n + 1 === shown ? "bg-ink" : "border-2 border-dashed border-[#c9b9fa]";
              return (
                <li key={n} className="text-center">
                  <span aria-hidden className={`block h-11 rounded-xl ${cls}`} />
                  <span className="text-[10px] font-bold text-muted">{dow.format(d).replace(".", "")}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-2.5 text-[13px] text-muted">Проходи тест каждый день, чтобы было с чем сравнить. Пропуск — это тоже данные, без вины.</p>
        </Card>
      )}
      {experiment && !finished && left > 0 && (
        <div className="rounded-card bg-t2 p-4">
          <h3 className="type-body-strong text-ink">
            Через {left} {plural(left, DAYS)} сравним
          </h3>
          <p className="mt-1 text-[13px] text-muted">Фокус до и во время эксперимента. Это не доказательство, только твои данные.</p>
        </div>
      )}
      {!experiment && <p className="text-[13px] font-semibold text-muted">Пробуй {EXPERIMENT_DAYS} дней подряд — потом сравним.</p>}

      {finished && result && (
        <Card>
          {result.diff === null ? (
            <p className="type-body text-ink">Мало дней с тестом, чтобы сравнить «до» и «после».</p>
          ) : (
            <p className="type-body-strong text-ink">
              {result.diff === 0
                ? `За эти ${EXPERIMENT_DAYS} дней баллы фокуса в среднем примерно такие же`
                : `За эти ${EXPERIMENT_DAYS} дней баллы фокуса в среднем на ${Math.abs(result.diff)} ${plural(result.diff, POINTS)} ${result.diff > 0 ? "выше" : "ниже"}`}
            </p>
          )}
          <p className="mt-1 type-caption text-muted">
            До: {result.before.days} {plural(result.before.days, DAYS)}, после: {result.after.days} {plural(result.after.days, DAYS)}. Это не доказательство, только твои данные.
          </p>
        </Card>
      )}

      {experiment ? (
        <Button variant="secondary" full onClick={onEnd} disabled={busy}>
          {finished ? "Завершить эксперимент" : "Остановить эксперимент"}
        </Button>
      ) : (
        <Button full onClick={onStart} disabled={busy}>
          Начать на {EXPERIMENT_DAYS} дней
        </Button>
      )}
      {tip && (
        <a href={tip.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center type-caption text-muted underline">
          Источник: {tip.source}
          <span className="sr-only"> (откроется в новой вкладке)</span>
        </a>
      )}
    </section>
  );
}

export function InsightsScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  /** null = the list (screen 15); a number = one Открытие in detail (screen 16). */
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([db.checkins.toArray(), db.focusTests.toArray(), getExperiment(), db.sessions.toArray()])
      .then(([checkins, tests, experiment, sessions]) => {
        if (!alive) return;
        const pairs = pairDays(checkins, tests);
        const days = usableDays(pairs);
        const all = days >= MIN_DAYS ? computeInsights(pairs) : [];
        const top = all.slice(0, 3);
        const byDay = latestTestByDay(tests);
        const now = new Date();
        const week = Array.from({ length: 7 }, (_, i) => {
          const d = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i)));
          return byDay.get(d)?.score ?? null;
        });
        setState({
          kind: "ready",
          days,
          week,
          tod: timeOfDay(tests),
          fit: feelByLength(sessions),
          tagFx: days >= MIN_DAYS ? tagEffects(pairs.map((p) => ({ data: p.checkin, score: p.score }))).filter((t) => Math.abs(t.diff) >= 3).slice(0, 5) : [],
          fitDays: new Set(sessions.filter((s) => isFeel(s.feel)).map((s) => s.date)).size,
          splits: Object.fromEntries(top.map((i) => [i.metric.key, splitMeans(pairs, i.metric)])),
          insights: top,
          candidate: pickExperiment(all),
          experiment,
          result: experiment ? experimentResult(tests, experiment.start) : null,
          today: dayKey(),
        });
      })
      .catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [reload]);

  const act = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
      setReload((n) => n + 1);
    }
  }, []);

  if (state.kind === "loading") {
    return (
      <div aria-busy role="status" aria-label="Загрузка" className="space-y-4">
        {[0, 1].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-card bg-surface-2" />
        ))}
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <Card as="section" className="text-center" aria-labelledby="ins-err">
        <p id="ins-err" role="alert" className="type-body text-ink">
          Не получилось посчитать. Данные целы.
        </p>
        <Button size="compact" className="mt-4" onClick={() => setReload((n) => n + 1)}>
          Попробовать снова
        </Button>
      </Card>
    );
  }

  const { days, insights, candidate, experiment, splits, week, tod, fit, fitDays, tagFx } = state;
  const locked = days < MIN_DAYS;
  const top = open !== null ? insights[open] : undefined;

  const start = (i: Insight) =>
    i.metric.experiment &&
    act(async () => {
      await startExperiment({ metric: i.metric.key, tip: i.metric.experiment!.tip, start: state.today });
      setOpen(null); // back to the list, where the running experiment lives
    });

  return (
    <div className="space-y-8">
      {locked ? (
        <LockedState days={days} />
      ) : insights.length === 0 ? (
        <EmptyState
          mood="calm"
          title="Явных связей пока нет"
          text={`Это нормально. Продолжай Минутку и тест — страницы появятся сами. Сейчас ${days} ${plural(days, DAYS)} данных.`}
        />
      ) : top ? (
        <section aria-labelledby="links-h">
          <h2 id="links-h" className="sr-only">
            Открытие
          </h2>
          <button type="button" onClick={() => setOpen(null)} className="-mt-3 mb-3 inline-flex min-h-10 items-center gap-1 rounded-full bg-chip px-3.5 text-[13px] font-bold text-ink">
            <ChevronLeft aria-hidden size={16} /> Все открытия
          </button>
          <InsightCard
            key={top.metric.key}
            insight={top}
            split={splits[top.metric.key] ?? null}
            canTest={!experiment && pickExperiment([top]) !== null}
            busy={busy}
            onTest={() => start(top)}
            explain={<AiExplain insight={top} />}
          />
        </section>
      ) : (
        <section aria-labelledby="links-h">
          <h2 id="links-h" className="sr-only">
            Что связано с фокусом
          </h2>
          <p className="-mt-5 mb-4 text-[14px] font-semibold text-muted">
            {insights.length} {plural(insights.length, ["открытие", "открытия", "открытий"])} по {days} {plural(days, DAYS_GEN)} отметок
          </p>
          <ul className="space-y-3" aria-label="Открытия">
            {insights.map((i, n) => (
              <li key={i.metric.key}>
                <button
                  type="button"
                  className={`pressable block w-full rounded-card p-4 text-left ${n === 0 ? "card-dark" : `text-ink ${n % 2 ? "bg-t3" : "bg-t2"}`}`}
                  onClick={() => {
                    setOpen(n);
                    window.scrollTo?.(0, 0);
                  }}
                >
                  <span className="flex items-center justify-between">
                    <span className={`eyebrow ${n === 0 ? "!text-dark-accent" : "!text-ink-2"}`}>{n === 0 ? "Самое заметное" : "Новое"}</span>
                    <span className={`text-[13px] font-bold ${n === 0 ? "text-dark-muted" : "text-muted"}`}>{i.days} дн.</span>
                  </span>
                  <span className="mt-2 block type-body-strong">{rowTitle(i.text)}</span>
                  <span className={`block text-[13px] ${n === 0 ? "text-dark-muted" : "text-muted"}`}>Связано, не «вызывает» · {i.strength}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!top && (experiment || (candidate && !insights.some((i) => pickExperiment([i]) !== null))) && (
        <ExperimentCard state={state} busy={busy} onStart={() => candidate && start(candidate)} onEnd={() => act(() => endExperiment())} />
      )}

      {!top && week.some((v) => v !== null) && <WeekCard week={week} />}

      {!top && tagFx.length > 0 && <TagEffectsCard fx={tagFx} days={days} />}
      {!top && tod && <TimeOfDayCard tod={tod} />}
      {!top && fitDays >= MIN_DAYS && <SessionFitCard fit={fit} days={fitDays} />}

      <div>
        <p className="type-caption text-muted">
          Расчёт на твоём устройстве, данные не покидают его. Это гипотезы, а не причины: на фокус влияет много всего сразу.
        </p>
        <a href={LIMITS_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost -ml-3 gap-1.5 px-3 text-[15px] leading-5">
          Почему это не причина?
          <ExternalLink aria-hidden size={16} />
          <span className="sr-only"> (откроется в новой вкладке)</span>
        </a>
      </div>
    </div>
  );
}

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

/** «Итоги недели»: a card link with 7 mini bars of баллы фокуса. */
function WeekCard({ week }: { week: (number | null)[] }) {
  const now = new Date();
  const has = week.some((v) => v !== null);
  return (
    <section aria-labelledby="wk-h">
      <SectionHeader id="wk-h" title="Итоги недели" action={{ label: "Открыть", href: "/week/" }} />
      <Link href="/week/" aria-label="Итоги недели: баллы фокуса за 7 дней" className="block rounded-card bg-surface p-5 e1 transition-colors active:bg-surface-3">
        <p className="type-caption text-muted">Баллы фокуса за 7 дней</p>
        <div aria-hidden className="mt-3 flex h-24 items-end gap-2">
          {week.map((v, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div
                className={`w-full max-w-8 origin-bottom animate-grow rounded-t-[8px] rounded-b-[3px] ${v === null ? "bg-surface-2" : i === 6 ? "bg-leaf-strong" : "bg-leaf"}`}
                style={{ height: `${v === null ? 6 : Math.max(10, (v / 100) * 72)}px`, animationDelay: `${i * 40}ms` }}
              />
              <span className={`type-label ${i === 6 ? "text-ink" : "font-normal text-muted"}`}>
                {WD[new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i)).getDay()]}
              </span>
            </div>
          ))}
        </div>
        {!has && <p className="mt-2 type-caption text-muted">Пройди тест, чтобы появились столбики.</p>}
      </Link>
    </section>
  );
}

/** «В твоих данных баллы фокуса чаще были выше в дни, когда X.» → «Фокус выше, когда X» (list row). */
const rowTitle = (text: string) => {
  const m = text.match(/(выше|ниже) в дни, (.+?)\.?$/);
  return m ? `Фокус ${m[1]}, ${m[2]}` : text;
};

/** «когда сна было больше» → «сна было больше» (short bar label). */
const short = (clause: string) => clause.replace(/^когда\s+/, "");

/** The main page of «Моя инструкция» (§7.9 p.5): chapter, phrase, badges, two bars, experiment, source. */
function InsightCard({
  insight: i,
  split,
  canTest,
  busy,
  onTest,
  explain,
}: {
  insight: Insight;
  split: SplitMeans | null;
  canTest: boolean;
  busy: boolean;
  onTest: () => void;
  /** Optional «Ответ AI» explanation block. */
  explain?: React.ReactNode;
}) {
  const sphereTitle = SPHERES.find((s) => s.key === i.metric.sphere)?.title ?? "";
  const max = split ? Math.max(split.high, split.low, 1) : 1;
  const tipKey = i.metric.experiment?.tip as TipKey | undefined;
  const tip = tipKey && Object.hasOwn(TIPS, tipKey) ? TIPS[tipKey] : undefined;
  const card = METRIC_CARD[i.metric.key];
  const headId = `ins-${i.metric.key}`;
  return (
    <article aria-labelledby={headId} className="animate-rise space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="eyebrow">Открытие</p>
        <span className="rounded-full bg-chip px-3 py-1.5 text-[13px] font-bold text-ink">{sphereTitle} · Фокус</span>
      </div>
      <h3 id={headId} className="text-[27px] leading-[1.05] font-extrabold tracking-[-0.04em] text-ink">
        {i.text}
      </h3>
      <div className="flex flex-wrap gap-2">
        <Badge className="bg-chip tabular-nums">связано · {i.days} {plural(i.days, DAYS)}</Badge>
        <Badge className="bg-chip">{i.strength} связь</Badge>
      </div>
      {split && (
        <figure className="glass p-4">
          <p className="mb-3 text-[13px] font-bold text-muted">Фокус в тесте, средний балл</p>
          <div
            className="flex items-end justify-center gap-6"
            role="img"
            aria-label={`Средние баллы фокуса: ${split.high} в дни «${short(i.metric.higher)}» (${split.highDays} ${plural(split.highDays, DAYS)}), ${split.low} в дни «${short(i.metric.lower)}» (${split.lowDays} ${plural(split.lowDays, DAYS)})`}
          >
            {(
              [
                [i.metric.higher, split.high, split.highDays],
                [i.metric.lower, split.low, split.lowDays],
              ] as const
            ).map(([label, v, n]) => (
              <div key={label} className="flex w-24 flex-col items-center">
                <span className="type-stat-s text-ink">{v}</span>
                <div className="mt-2 flex h-24 w-full items-end">
                  <div
                    className={`w-full origin-bottom animate-grow rounded-[12px] ${v === max ? "bg-[#c9b9fa]" : "bg-surface-2"}`}
                    style={{ height: `${Math.max(10, (v / max) * 96)}px` }}
                  />
                </div>
                <span className="mt-2 text-center type-caption text-ink-2">{short(label)}</span>
                <span className="type-caption text-muted tabular-nums">
                  {n} {plural(n, DAYS)}
                </span>
              </div>
            ))}
          </div>
          <figcaption className="mt-3 text-center type-caption text-muted">из 100 · твои данные</figcaption>
        </figure>
      )}
      {explain}
      {(tip || card) && (
        <div className="glass flex items-center gap-3 p-4">
          <span aria-hidden className="size-9 shrink-0 rounded-xl bg-t5" />
          <div className="min-w-0 text-[13px]">
            {tip && (
              <a href={tip.url} target="_blank" rel="noopener noreferrer" className="block font-extrabold text-ink underline-offset-2 hover:underline">
                Источник: {tip.source}
                <span className="sr-only"> (откроется в новой вкладке)</span>
              </a>
            )}
            {card && (
              <Link href={cardHref(card)} className="inline-flex min-h-8 items-center font-bold text-accent-text">
                Что говорят исследования
              </Link>
            )}
          </div>
        </div>
      )}
      {canTest && (
        <Button full onClick={onTest} disabled={busy}>
          Проверить экспериментом
        </Button>
      )}
      <p className="text-center text-[11px] text-muted">Не является медицинской консультацией</p>
    </article>
  );
}

/** Before day 7 (§5.9, §7.9 p.3): Фоку with a book, leaf progress, «осталось N дней». */
function LockedState({ days }: { days: number }) {
  const left = MIN_DAYS - days;
  return (
    <section aria-labelledby="locked-title" className="flex flex-col items-center px-5 py-8 text-center">
      <Oskin stage={1} prop="book" mood="calm" size={96} />
      <h2 id="locked-title" className="mt-4 type-title text-ink">
        Открытия появятся после {MIN_DAYS} дней Минутки
      </h2>
      <p className="mt-2 type-body text-muted">Считаются дни, где есть и Минутка, и тест фокуса.</p>
      <LeafProgress className="mt-5" total={MIN_DAYS} done={days} today={days} label={`${days} из ${MIN_DAYS} дней`} />
      <p className="mt-3 type-caption text-ink-2 tabular-nums">
        <span>{days} из {MIN_DAYS} дней</span> · осталось {left} {plural(left, DAYS)}
      </p>
      <div className="mt-5 flex flex-col items-center gap-2">
        <Link href="/checkin/" className={buttonClass("primary", { size: "compact" })}>
          Сделать Минутку
        </Link>
        <Link href="/test/" className={buttonClass("ghost")}>
          Пройти тест фокуса
        </Link>
      </div>
    </section>
  );
}

/** «Время дня»: average баллы фокуса by morning / day / evening (all tests). */
function TimeOfDayCard({ tod }: { tod: TimeOfDay }) {
  const shown = tod.parts.filter((p) => p.avg !== null);
  if (shown.length < 2) return null;
  const tests = tod.parts.reduce((a, p) => a + p.tests, 0);
  return (
    <section aria-labelledby="tod-h">
      <SectionHeader id="tod-h" title="Время дня" meta={`по ${tod.days} ${plural(tod.days, DAYS_GEN)}`} />
      <Card>
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-s-work-tint text-s-work-ink">
            <Clock size={22} strokeWidth={2} />
          </span>
          <div>
            <p className="type-body-strong text-ink">
              {tod.best ? `В твоих данных баллы фокуса в среднем выше ${tod.best.gen}` : "Заметной разницы по времени дня пока нет"}
            </p>
            <p className="mt-0.5 type-caption text-muted">
              {tests} {plural(tests, ["тест", "теста", "тестов"])}
            </p>
          </div>
        </div>
        <ul className="mt-4 space-y-3">
          {tod.parts.map((p) => (
            <li key={p.key}>
              <div className="flex justify-between type-caption">
                <span className="text-ink">{p.label}</span>
                <span className="font-semibold text-ink tabular-nums">
                  {p.avg !== null ? `${p.avg} ${plural(p.avg, POINTS)}` : <span className="font-normal text-muted">мало тестов</span>}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-surface-2" aria-hidden>
                {p.avg !== null && <div className={`h-full rounded-full ${tod.best?.key === p.key ? "bg-leaf-strong" : "bg-line-strong"}`} style={{ width: `${p.avg}%` }} />}
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 type-caption text-muted">
          Средние баллы фокуса по всем тестам; разницу меньше {MIN_GAP} баллов не считаем.
          {tod.best && " Можно попробовать ставить сложные задачи на это время и посмотреть, что изменится."}
        </p>
      </Card>
    </section>
  );
}

/** «Твои занятия и фокус»: check-in tags with the biggest score difference (≥7 days). */
function TagEffectsCard({ fx, days }: { fx: TagEffect[]; days: number }) {
  return (
    <section aria-labelledby="tagfx-h">
      <SectionHeader id="tagfx-h" title="Твои занятия и фокус" meta={`по ${days} ${plural(days, DAYS_GEN)}`} />
      <List aria-label="Отметки и баллы фокуса">
        {fx.map((t) => {
          const sp = SPHERE_STYLE[t.sphere as SphereKey] ?? SPHERE_STYLE.work;
          return (
            <Row
              key={`${t.sphere}-${t.key}`}
              icon={sp.icon}
              iconClass={`${sp.tint} ${sp.ink}`}
              title={t.label}
              subtitle={`${t.withDays} ${plural(t.withDays, DAYS)}${t.withDays < 5 ? " · пока мало" : " с этим"}`}
              value={
                <span
                  className={`type-body-strong tabular-nums ${t.diff > 0 ? "text-leaf-deep" : "text-ink-2"}`}
                  aria-label={`в среднем на ${Math.abs(t.diff)} ${plural(Math.abs(t.diff), POINTS)} ${t.diff > 0 ? "выше" : "ниже"}`}
                >
                  {t.diff > 0 ? "+" : "−"}
                  {Math.abs(t.diff)}
                </span>
              }
            />
          );
        })}
      </List>
      <p className="mt-2 px-1 type-caption text-muted">
        Разница средних баллов фокуса в дни с отметкой и без неё. Это связь, а не причина: такие дни отличаются и сном, и нагрузкой, и настроением.
      </p>
    </section>
  );
}

/** «Длина захода»: how the user rated 15/25/50-minute sessions (needs ≥2 lengths with ≥3 ratings). */
function SessionFitCard({ fit, days }: { fit: ReturnType<typeof feelByLength>; days: number }) {
  const shown = fit.filter((f) => f.avg !== null).sort((a, b) => b.avg! - a.avg!);
  if (shown.length < 2) return null;
  const best = shown[0]!.avg! - shown[1]!.avg! >= 0.3 ? shown[0]! : null;
  const rated = fit.reduce((a, f) => a + f.rated, 0);
  const word = (avg: number) => FEELS[Math.round(avg) - 1]!;
  return (
    <section aria-labelledby="fit-h">
      <SectionHeader id="fit-h" title="Длина тихого захода" meta={`по ${days} ${plural(days, DAYS_GEN)}`} />
      <p className="-mt-1 mb-3 type-caption text-muted">
        {best ? `Заходы по ${best.minutes} минут ты чаще оцениваешь выше` : "Оценки заходов разной длины пока похожи"} · {rated} {plural(rated, ["оценка", "оценки", "оценок"])}
      </p>
      <List aria-label="Оценки по длине захода">
        {fit
          .filter((f) => f.rated > 0)
          .map((f) => (
            <Row
              key={f.minutes}
              icon={Timer}
              iconClass={best?.minutes === f.minutes ? "bg-steppe text-leaf-deep" : "bg-surface-2 text-ink-2"}
              title={`${f.minutes} мин`}
              subtitle={f.avg === null ? "мало оценок" : `в среднем «${word(f.avg).label.toLowerCase()}»`}
              value={`${f.rated} ${plural(f.rated, ["оценка", "оценки", "оценок"])}`}
            />
          ))}
      </List>
      <p className="mt-2 px-1 type-caption text-muted">Это твои ощущения, а не замер. Удобная длина — та, которую легче повторять.</p>
    </section>
  );
}

/** «Ответ AI» under the main Открытие: only with the proxy configured, always tied to a knowledge-base card. */
function AiExplain({ insight }: { insight: Insight }) {
  const [res, setRes] = useState<Awaited<ReturnType<typeof explainInsight>> | "none">(null);
  useEffect(() => {
    if (!aiEnabled()) return;
    let alive = true;
    explainInsight({ text: insight.text, metric: insight.metric.key, days: insight.days }).then((r) => alive && setRes(r ?? "none"));
    return () => {
      alive = false;
    };
  }, [insight]);
  if (!res || res === "none") return null;
  return (
    <div className="rounded-card bg-t1 p-4">
      <p className="eyebrow">Ответ AI</p>
      <p className="mt-1.5 text-[14px] text-ink">{res.text}</p>
      <Link href={cardHref(res.card.id)} className="mt-1.5 inline-flex min-h-8 items-center text-[12px] font-bold text-accent-text">
        Источник: {res.card.title} · {res.card.sources.map((x) => x.name).join(", ")}
      </Link>
    </div>
  );
}
