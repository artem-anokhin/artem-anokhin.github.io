"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, Coffee, Flag, Users, Volume2, VolumeX, Wind, X, Zap } from "lucide-react";
import { db, dayKey } from "@/lib/db";
import {
  SESSION_LENGTHS,
  TASK_MAX,
  cleanTask,
  cancelSession,
  finishSession,
  getActiveSession,
  FEELS,
  markAway,
  minutesByDay,
  rateSession,
  parseTogether,
  togetherLink,
  type Together,
  recentTasks,
  remainingMs,
  startSession,
  type ActiveSession,
  type SessionLength,
} from "@/lib/focusSession";
import { plural } from "@/lib/plural";
import { tap } from "@/lib/haptics";
import { hasCrisisWording } from "@/lib/crisis";
import { NOISES, chime, isNoiseId, playNoise, stopNoise, unlockAudio, type NoiseId } from "@/lib/sound";
import { CrisisCard } from "@/components/CrisisCard";
import { loadTree } from "@/lib/garden";
import { sproutPhase } from "./GrowingSprout";
import { ShanyrakTimer } from "./ShanyrakTimer";
import { Orb } from "@/components/brand/Orb";
import { DawnScene, type OskinStage } from "@/components/brand/Oskin";
import { ShareSession } from "./ShareSession";
import { listGoals, openSteps, toggleStep, type GoalStep } from "@/lib/goals";
import { NewAwardChip } from "@/components/tree/NewAwardChip";
import { Button, Card, Chip, List, Row, SectionHeader, Sheet, Stat, TextField, buttonClass } from "@/components/ui/kit";
import { ProgressRing } from "@/components/ui/visuals";

type View =
  | { kind: "loading" }
  | { kind: "setup" }
  | { kind: "running"; active: ActiveSession }
  | { kind: "done"; id?: number; minutes: number; away: number; task?: string; feel?: 1 | 2 | 3 }
  | { kind: "break"; endsAt: number };

const BREAK_MIN = 5;
const NOISE_KEY = "focusNoise";

const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** Hide the app navigation while a session runs (see globals.css). */
function useImmersive(on: boolean) {
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.immersive = "1";
    return () => {
      delete document.documentElement.dataset.immersive;
    };
  }, [on]);
}

/** Keep the screen on during a session where the browser allows it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    const request = () =>
      (navigator as Navigator & { wakeLock: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock
        .request("screen")
        .then((l) => {
          if (gone) void l.release().catch(() => {});
          else lock = l;
        })
        .catch(() => {});
    void request();
    // The browser drops the lock when the tab hides; take it again on return.
    const onVis = () => document.visibilityState === "visible" && !gone && void request();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}

/** «Тихий заход»: setup follows the app theme (night scene band); running, finish and break are night screens. */
export function FocusScreen() {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [length, setLength] = useState<SessionLength>(25);
  const [stats, setStats] = useState({ today: 0, week: 0, stage: 0, days: [] as { label: string; min: number }[] });
  const [task, setTask] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [steps, setSteps] = useState<GoalStep[]>([]);
  const [stepDone, setStepDone] = useState<"" | "done" | "error">("");
  const [noise, setNoise] = useState<NoiseId>("off");
  const [muted, setMuted] = useState(false);
  const [invite, setInvite] = useState<Together | null>(null);
  const [inviteStatus, setInviteStatus] = useState<"" | "copied" | "error" | "busy">("");
  const [now, setNow] = useState(() => Date.now());
  const [confirmStop, setConfirmStop] = useState(false);
  const [error, setError] = useState(false);
  const finishing = useRef(false);

  const loadStats = useCallback(async () => {
    const [sessions, tree] = await Promise.all([db.sessions.toArray(), loadTree()]);
    const key = dayKey();
    const n = new Date();
    const weekAgo = dayKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 6));
    const byDay = minutesByDay(sessions);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (6 - i));
      return { label: WD[d.getDay()]!, min: byDay.get(dayKey(d)) ?? 0 };
    });
    setStats({
      days,
      today: sessions.filter((s) => s.date === key).reduce((a, s) => a + s.minutes, 0),
      week: sessions.filter((s) => s.date >= weekAgo && s.date <= key).reduce((a, s) => a + s.minutes, 0),
      stage: tree.stage,
    });
    setRecent(recentTasks(sessions));
    setSteps(openSteps(await listGoals().catch(() => [])));
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const active = await getActiveSession();
      await loadStats();
      const saved = (await db.settings.get(NOISE_KEY))?.value;
      if (!alive) return;
      if (isNoiseId(saved)) setNoise(saved);
      if (!active) setInvite(parseTogether(window.location.search));
      const preset = cleanTask(new URLSearchParams(window.location.search).get("task"));
      if (preset) setTask(preset);
      setView(active ? { kind: "running", active } : { kind: "setup" });
    })().catch(() => alive && setView({ kind: "setup" }));
    return () => {
      alive = false;
    };
  }, [loadStats]);

  const running = view.kind === "running";
  useImmersive(running);
  useWakeLock(running);

  // Tick once a second; finish when time is up.
  const ticking = running || view.kind === "break";
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  // Leaving the app during a session is counted (gently shown at the end), like Forest.
  useEffect(() => {
    if (!running) return;
    const onVis = () => {
      if (document.visibilityState === "hidden") void markAway().catch(() => {});
      else setNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [running]);

  // Noise plays only while a session runs.
  useEffect(() => {
    if (!running || muted) return;
    playNoise(noise);
    return () => stopNoise();
  }, [running, muted, noise]);

  // Break over → chime and back to setup.
  useEffect(() => {
    if (view.kind !== "break") return;
    const id = setTimeout(() => {
      chime();
      tap("success");
      setView({ kind: "setup" });
    }, Math.max(0, view.endsAt - Date.now()));
    return () => clearTimeout(id);
  }, [view]);

  useEffect(() => {
    if (view.kind !== "running" || remainingMs(view.active, now) > 0 || finishing.current) return;
    finishing.current = true;
    const minutes = view.active.minutes;
    finishSession()
      .then(async (row) => {
        await loadStats().catch(() => {}); // stats are cosmetic; the session is already saved
        if (row) {
          tap("success");
          chime();
        }
        setStepDone("");
        setView(row ? { kind: "done", id: row.id, minutes, away: row.away ?? 0, task: row.task } : { kind: "setup" });
      })
      .catch(() => {
        setError(true);
        setView({ kind: "setup" });
      });
    // `finishing` stays true until the next start: a late tick must not finish twice.
  }, [view, now, loadStats]);

  // Show the time left in the tab title while running.
  useEffect(() => {
    if (view.kind !== "running") return;
    const prev = document.title;
    document.title = `${fmt(remainingMs(view.active, now))} · Фокус`;
    return () => {
      document.title = prev;
    };
  }, [view, now]);

  async function onJoin() {
    if (!invite?.ok) return;
    setError(false);
    finishing.current = false;
    unlockAudio();
    const active = await startSession(invite.minutes, undefined, invite.startedAt, task, true).catch(() => null);
    if (!active) return setError(true);
    // A session already running (e.g. in another tab) keeps its own timer.
    if (active.startedAt !== invite.startedAt) setInviteStatus("busy");
    window.history.replaceState(null, "", "/focus/");
    setInvite(null);
    setNow(Date.now());
    setView({ kind: "running", active });
  }

  async function onInvite(a: ActiveSession) {
    const url = togetherLink(window.location.origin, a);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Учимся вместе в FocusAI", text: `Фокус-сессия ${a.minutes} минут — присоединяйся`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setInviteStatus("copied");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setInviteStatus("error");
    }
  }

  async function onStart() {
    setError(false);
    finishing.current = false;
    unlockAudio(); // inside the tap, so noise and the end chime may play
    const active = await startSession(length, undefined, Date.now(), task).catch(() => null);
    if (!active) return setError(true);
    setNow(Date.now());
    setView({ kind: "running", active });
  }

  async function onStop() {
    try {
      await cancelSession();
    } catch {
      setError(true);
    }
    setConfirmStop(false);
    setView({ kind: "setup" });
  }

  function pickNoise(id: NoiseId) {
    setNoise(id);
    void db.settings.put({ key: NOISE_KEY, value: id }).catch(() => {});
  }

  function startBreak() {
    unlockAudio(); // inside the tap so the end chime can play
    setNow(Date.now());
    setView({ kind: "break", endsAt: Date.now() + BREAK_MIN * 60_000 });
  }

  const stage = Math.max(0, Math.min(4, stats.stage)) as OskinStage;
  const recentOnly = recent.filter((r) => !steps.some((st) => st.text === r));

  if (view.kind === "setup" || view.kind === "loading") {
    return (
      <div className="stagger">
        <header className="pt-1">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label="Назад" className="grid size-10 place-items-center rounded-full bg-chip text-ink">
              <ChevronLeft aria-hidden size={22} />
            </Link>
            <h1 className="text-[17px] font-extrabold">Тихий заход</h1>
            <span className="size-10" />
          </div>
          <p className="mt-3 type-display text-ink">Одна задача. Тишина.</p>
        </header>

        {invite && (
          <Card as="section" aria-labelledby="together-h" className="mt-5">
            <h2 id="together-h" className="flex items-center gap-2 type-body-strong text-ink">
              <Users aria-hidden size={20} className="text-accent-text" /> Учимся вместе
            </h2>
            {invite.ok ? (
              <>
                <p className="mt-1 type-caption text-ink-2">Друг начал сессию на {invite.minutes} минут. Присоединяйтесь — закончите одновременно.</p>
                <Button variant="secondary" size="compact" className="mt-3" onClick={onJoin}>
                  Присоединиться
                </Button>
              </>
            ) : (
              <p className="mt-1 type-caption text-ink-2">
                {invite.reason === "late"
                  ? "Эта совместная сессия уже идёт дольше 3 минут. Начните свою — и позовите друга в ответ."
                  : "Ссылка из будущего — проверьте время на телефоне."}
              </p>
            )}
          </Card>
        )}


        {view.kind === "loading" ? (
          <div aria-busy="true" className="mt-6 h-64 animate-pulse rounded-card bg-surface-2" />
        ) : (
          <>
            <div className="glass mt-4 p-4">
              <TextField
                id="task"
                label={
                  <>
                    Над чем работаешь? <span className="font-normal text-muted">· необязательно</span>
                  </>
                }
                value={task}
                maxLength={TASK_MAX}
                onChange={(e) => setTask(e.target.value)}
                placeholder="Например, курсовая"
                autoComplete="off"
              />
              {(steps.length > 0 || recentOnly.length > 0) && (
                <div className="-mx-5 mt-2 flex scroll-px-5 gap-2 overflow-x-auto px-5 py-1" role="group" aria-label="Подсказки задач">
                  {steps.map((st) => (
                    <Chip
                      key={`${st.goalId}-${st.index}`}
                      icon={Flag}
                      selected={task === st.text}
                      onClick={() => setTask(st.text)}
                      aria-label={`Шаг цели «${st.goal}»: ${st.text}`}
                    >
                      {st.text}
                    </Chip>
                  ))}
                  {recentOnly.map((r) => (
                    <Chip key={r} selected={task === r} onClick={() => setTask(r)}>
                      {r}
                    </Chip>
                  ))}
                </div>
              )}
              {hasCrisisWording(task) && (
                <div className="mt-3">
                  <CrisisCard />
                </div>
              )}
            </div>

            <fieldset className="glass mt-3 p-4">
              <legend className="float-left mb-2.5 w-full type-body-strong text-ink">Сколько минут</legend>
              <div className="clear-both grid gap-1.5" style={{ gridTemplateColumns: `repeat(${SESSION_LENGTHS.length}, minmax(0, 1fr))` }}>
                {SESSION_LENGTHS.map((m) => (
                  <button key={m} type="button" aria-pressed={m === length} aria-label={`${m} мин`} onClick={() => setLength(m)} className="choice h-11 rounded-full text-[15px] tabular-nums">
                    {m}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="glass mt-3 p-4">
              <legend id="noise-l" className="float-left mb-2.5 w-full type-body-strong text-ink">
                Фон
              </legend>
              <div className="clear-both flex flex-wrap gap-1.5">
                {NOISES.map((n) => (
                  <button key={n.id} type="button" aria-pressed={noise === n.id} onClick={() => pickNoise(n.id)} className="choice h-10 rounded-full px-3.5 text-[13px]">
                    {n.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13px] text-muted">Звук создаётся на устройстве и играет только во время сессии.</p>
            </fieldset>

            {/* Sticky CTA above the tab bar (§7.6 п.6). */}
            <div className="sticky bottom-[calc(92px+env(safe-area-inset-bottom))] z-10 mt-4 pt-3 pb-3 md:bottom-0">
              <Button full onClick={onStart}>
                Начать · {length} {plural(length, ["минута", "минуты", "минут"])}
              </Button>
              {error && (
                <p role="alert" className="mt-2 type-caption text-danger">
                  Не получилось сохранить сессию. Попробуйте ещё раз.
                </p>
              )}
            </div>

            <section aria-labelledby="week-focus-h" className="mt-8">
              <SectionHeader id="week-focus-h" title="Фокус за 7 дней" />
              <Card>
                <div className="flex gap-8">
                  <Stat size="s" value={stats.today} unit="мин" caption="сегодня" />
                  <Stat size="s" value={stats.week} unit="мин" caption="за 7 дней" />
                </div>
                <WeekBars days={stats.days} />
              </Card>
            </section>

            <List className="mt-4">
              <Row href="/breathe/" icon={Wind} iconClass="bg-s-caffeine-tint text-s-caffeine-ink" title="Дыхание перед сессией" subtitle="1 минута · вдох 4 с, выдох 6 с" chevron />
              <Row href="/tests/" icon={Zap} iconClass="bg-s-work-tint text-s-work-ink" title="Тесты внимания и памяти" subtitle="Реакция, «Цвет и слово», «Запомни порядок»" chevron />
            </List>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="night fixed inset-0 z-30 overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {view.kind === "running" && (
          <div className="flex flex-1 flex-col text-center">
            <div className="flex min-h-11 items-center gap-2 pr-2 pl-5">
              <p className="min-w-0 flex-1 truncate text-left type-label text-night-muted">
                {view.active.task ? view.active.task : "Фокус"} · {view.active.minutes} минут
              </p>
              <button type="button" aria-label="Остановить заход" onClick={() => setConfirmStop(true)} className="grid size-11 shrink-0 place-items-center rounded-full text-night-muted transition-colors active:bg-night-2">
                <X aria-hidden size={24} strokeWidth={2} />
              </button>
            </div>
            <RunningScene active={view.active} now={now} stage={stage} />
            <p className="mx-auto mt-6 max-w-xs px-5 type-caption text-night-muted">Телефон — экраном вниз. Можно закрыть вкладку: таймер продолжится.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 px-5">
              {noise !== "off" && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-pressed={muted}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-night-2 px-4 text-[15px] font-semibold text-night-ink transition-colors"
                >
                  {muted ? <VolumeX aria-hidden size={18} /> : <Volume2 aria-hidden size={18} />}
                  {muted ? "Звук выключен" : NOISES.find((n) => n.id === noise)?.label}
                </button>
              )}
              <button type="button" onClick={() => onInvite(view.active)} className="inline-flex h-11 items-center gap-2 rounded-full bg-night-2 px-4 text-[15px] font-semibold text-night-ink">
                <Users aria-hidden size={18} /> Позвать друга
              </button>
            </div>
            <p role="status" className="mt-2 px-5 type-caption text-night-muted empty:hidden">
              {inviteStatus === "copied"
                ? "Ссылка скопирована — отправьте её другу."
                : inviteStatus === "error"
                  ? "Не получилось поделиться ссылкой."
                  : inviteStatus === "busy"
                    ? "У вас уже шла своя сессия — продолжаем её."
                    : ""}
            </p>
            <div className="mt-auto px-5 pt-6">
              <button type="button" onClick={() => setConfirmStop(true)} className={`${buttonClass("ghost", { full: true })} !text-link-night`}>
                Завершить раньше
              </button>
            </div>
            <Sheet
              open={confirmStop}
              onClose={() => setConfirmStop(false)}
              title="Завершить раньше?"
              actions={
                <>
                  <Button full onClick={() => setConfirmStop(false)}>
                    Продолжить
                  </Button>
                  <Button variant="ghost" full onClick={onStop}>
                    Завершить
                  </Button>
                </>
              }
            >
              Лист за эту сессию не засчитается. Время, что уже прошло, всё равно было твоим.
            </Sheet>
          </div>
        )}

        {view.kind === "done" && (
          <div id="session-done" className="flex flex-1 flex-col text-center" role="status">
            <div className="mt-9">
              <DawnScene night stage={stage} mood="happy" prop="arms-up" height={240} heroScale={stage === 0 ? 1.6 : 1} title="Өскін радуется" />
            </div>
            <div className="px-5">
              <p className="mt-6 type-label-caps text-[#8FD3A0]">+1 лист Өскіну</p>
              <h1 className="mt-2 flex items-baseline justify-center gap-2 text-night-ink">
                <span className="type-stat">{view.minutes}</span>{" "}
                <span className="type-body-strong text-night-muted">
                  {plural(view.minutes, ["минута", "минуты", "минут"])} фокуса
                </span>
              </h1>
              {view.task && <p className="mt-1 type-body text-night-ink/85">{view.task}</p>}
              <div className="mt-4 flex justify-center">
                <NewAwardChip night />
              </div>
              {view.task && hasCrisisWording(view.task) && (
                <div className="mt-4">
                  <CrisisCard />
                </div>
              )}
              {(() => {
                const st = steps.find((x) => x.text === view.task);
                if (!st && stepDone !== "done") return null;
                return stepDone === "done" ? (
                  <p className="mt-4 inline-flex items-center gap-2 type-body-strong text-night-ink" role="status">
                    <Flag aria-hidden size={16} /> Шаг цели отмечен
                  </p>
                ) : (
                  <Button
                    variant="night"
                    size="compact"
                    icon={Flag}
                    className="mt-4"
                    onClick={async () => {
                      const ok = await toggleStep(st!.goalId, st!.index).catch(() => null);
                      setStepDone(ok ? "done" : "error");
                      if (ok) setSteps(openSteps(await listGoals().catch(() => [])));
                    }}
                  >
                    Шаг «{st!.text}» сделан
                  </Button>
                );
              })()}
              {stepDone === "error" && (
                <p role="alert" className="mt-2 type-caption text-night-ink">
                  Не получилось отметить шаг.
                </p>
              )}
              {view.id !== undefined && (
                <fieldset className="mt-6">
                  <legend className="mb-2 w-full text-center type-label text-night-muted">Как прошла сессия?</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {FEELS.map((f) => {
                      const on = view.feel === f.value;
                      return (
                        <button
                          key={f.value}
                          type="button"
                          aria-pressed={on}
                          onClick={async () => {
                            const id = view.id!;
                            if (await rateSession(id, f.value).catch(() => false)) {
                              tap("light");
                              setView((v) => (v.kind === "done" && v.id === id ? { ...v, feel: f.value } : v));
                            }
                          }}
                          className={`flex min-h-16 flex-col items-center justify-center rounded-field transition-colors ${
                            on ? "bg-[#15291F] text-[#8FD3A0] shadow-[inset_0_0_0_2px_#5DBB7A,0_3px_0_#5DBB7A]" : "bg-night-2 text-night-ink shadow-[0_3px_0_var(--color-night-lip)]"
                          }`}
                        >
                          <span aria-hidden className="text-[22px] leading-none">
                            {f.emoji}
                          </span>
                          <span className="mt-1 type-label">{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              <p className="mt-6 type-caption text-night-muted">
                {view.away === 0 ? (
                  "Ни разу не выходили из приложения — чистый фокус."
                ) : (
                  <>
                    Выходили из приложения {view.away} {plural(view.away, ["раз", "раза", "раз"])}. Если телефон рядом отвлекает, попробуйте убрать его подальше.{" "}
                    <a href="https://news.utexas.edu/2017/06/26/the-mere-presence-of-your-smartphone-reduces-brain-power" target="_blank" rel="noopener noreferrer" className="text-link-night underline underline-offset-2">
                      Исследование
                      <span className="sr-only"> (откроется в новой вкладке)</span>
                    </a>{" "}
                    (подтверждено частично)
                  </>
                )}
              </p>
              <p className="mt-2 type-caption text-night-muted">
                Перерыв 5 минут: встаньте, разомнитесь. Короткие перерывы связаны с бодростью.{" "}
                <a href="https://pubmed.ncbi.nlm.nih.gov/36044424/" target="_blank" rel="noopener noreferrer" className="text-link-night underline underline-offset-2">
                  Мета-анализ микро-перерывов
                  <span className="sr-only"> (откроется в новой вкладке)</span>
                </a>
              </p>
            </div>
            <div className="mt-auto grid gap-2 px-5 pt-6">
              <Button full icon={Coffee} onClick={startBreak}>
                Перерыв {BREAK_MIN} минут
              </Button>
              <button type="button" onClick={() => setView({ kind: "setup" })} className={`${buttonClass("ghost", { full: true })} !text-link-night`}>
                Готово
              </button>
              <ShareSession minutes={view.minutes} todayMinutes={stats.today} task={view.task} />
              <Link href="/tree/" className="inline-flex min-h-11 items-center justify-center type-caption text-night-muted underline underline-offset-2">
                Посмотреть сад
              </Link>
            </div>
          </div>
        )}

        {view.kind === "break" && <BreakView endsAt={view.endsAt} now={now} length={length} onEnd={() => setView({ kind: "setup" })} onNext={onStart} />}
      </div>
    </div>
  );
}

/** Running view centrepiece (§7.7): big timer, then the night scene with the moon-path ring. */
function RunningScene({ active, now, stage }: { active: ActiveSession; now: number; stage: OskinStage }) {
  const left = remainingMs(active, now);
  const p = 1 - left / (active.minutes * 60_000);
  return (
    <>
      <p className="sr-only" aria-live="polite">
        {sproutPhase(p)}
      </p>
      <div className="mt-6">
        <ShanyrakTimer progress={p} label={`Осталось ${fmt(left)}`}>
          <p className="text-[56px] leading-[60px] font-extrabold tracking-[-0.04em] text-night-ink tabular-nums" aria-hidden>
            {fmt(left)}
          </p>
          <p className="text-[14px] font-semibold text-[#9c94bf]">осталось</p>
        </ShanyrakTimer>
      </div>
      <Orb size={56} animated className="mx-auto mt-2 opacity-90" title={`Стадия ${stage + 1} из 5`} />
    </>
  );
}

const BREAK_IDEAS = ["Встаньте и пройдитесь", "Выпейте воды", "Посмотрите в окно, вдаль", "Потянитесь, расправьте плечи"];

/** Short break timer after a session (micro-breaks meta-analysis, docs/sources.md). */
function BreakView({
  endsAt,
  now,
  length,
  onEnd,
  onNext,
}: {
  endsAt: number;
  now: number;
  length: number;
  onEnd: () => void;
  onNext: () => void;
}) {
  const left = Math.max(0, endsAt - now);
  const p = 1 - left / (BREAK_MIN * 60_000);
  return (
    <div className="flex flex-1 flex-col items-center justify-center-safe gap-6 px-5 text-center">
      <p className="type-label-caps text-night-muted">Перерыв</p>
      <ProgressRing night size={220} stroke={8} value={p} color="#5DBB7A" label={`Перерыв, осталось ${fmt(left)}`}>
        <Coffee aria-hidden size={56} className="text-night-ink/85" />
      </ProgressRing>
      <p className="type-stat text-night-ink" aria-live="off">
        {fmt(left)}
      </p>
      <ul className="w-full max-w-sm divide-y divide-white/10 rounded-card bg-night-2 text-left">
        {BREAK_IDEAS.map((i) => (
          <li key={i} className="px-4 py-3 type-body text-night-ink">
            {i}
          </li>
        ))}
      </ul>
      <p className="max-w-sm type-caption text-night-muted">
        Перерывы до 10 минут связаны с бодростью и меньшей усталостью.{" "}
        <a href="https://pubmed.ncbi.nlm.nih.gov/36044424/" target="_blank" rel="noopener noreferrer" className="text-link-night underline underline-offset-2">
          Источник
          <span className="sr-only"> (откроется в новой вкладке)</span>
        </a>
      </p>
      <Button full className="max-w-sm" onClick={onNext}>
        Ещё сессия · {length} мин
      </Button>
      <button type="button" onClick={onEnd} className={`${buttonClass("ghost", { full: true })} -mt-4 max-w-sm !text-link-night`}>
        Закончить перерыв
      </button>
    </div>
  );
}

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

/** Tiny 7-day bar chart of focus minutes (app theme). */
function WeekBars({ days }: { days: { label: string; min: number }[] }) {
  if (days.length === 0) return null;
  const max = Math.max(25, ...days.map((d) => d.min));
  return (
    <div className="mt-4 flex h-20 items-end gap-2" role="img" aria-label={`Минуты фокуса по дням: ${days.map((d) => `${d.label} ${d.min}`).join(", ")}`}>
      {days.map((d, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1" aria-hidden>
          <div
            className={`w-full rounded-[4px] ${d.min === 0 ? "bg-surface-2" : i === 6 ? "bg-leaf-strong" : "bg-leaf"}`}
            style={{ height: `${d.min === 0 ? 4 : Math.max(8, (d.min / max) * 56)}px` }}
          />
          <span className={`type-label ${i === 6 ? "text-ink" : "font-normal text-muted"}`}>{d.label}</span>
        </div>
      ))}
    </div>
  );
}
