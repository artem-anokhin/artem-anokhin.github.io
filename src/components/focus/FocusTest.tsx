"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  TEST_DURATION_MS,
  phaseAt,
  press,
  startSession,
  summarize,
  tick,
  type FocusSummary,
  type Session,
} from "@/lib/focusTest";
import { saveFocusTest } from "@/lib/focusResults";
import { db, dayKey } from "@/lib/db";
import { latestTestByDay } from "@/lib/today";
import { X } from "lucide-react";
import { buttonClass } from "@/components/ui/kit";
import { DropIcon, ProgressRing } from "@/components/ui/visuals";

type View = "intro" | "running" | "result";
type SaveStatus = "saving" | "saved" | "error" | "skipped";

const DISCLAIMER = "Не является медицинской консультацией.";

export function FocusTest() {
  const [view, setView] = useState<View>("intro");
  const [interrupted, setInterrupted] = useState(false);
  const [stimulus, setStimulus] = useState(false);
  const [leftMs, setLeftMs] = useState(TEST_DURATION_MS);
  const [feedback, setFeedback] = useState("");
  const [summary, setSummary] = useState<FocusSummary | null>(null);
  const [save, setSave] = useState<SaveStatus>("skipped");
  /** Mean of the latest test per day over the previous 7 days (today excluded). */
  const [weekAvg, setWeekAvg] = useState<number | null>(null);

  useEffect(() => {
    if (view !== "result") return;
    let alive = true;
    const today = dayKey();
    const n = new Date();
    const from = dayKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() - 7));
    db.focusTests
      .toArray()
      .then((all) => {
        const days = [...latestTestByDay(all.filter((t) => t.date >= from && t.date < today)).values()];
        if (alive) setWeekAvg(days.length ? Math.round(days.reduce((a, t) => a + t.score, 0) / days.length) : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [view]);
  const session = useRef<Session | null>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  const store = useCallback(async (s: FocusSummary) => {
    if (s.score === null) return setSave("skipped");
    setSave("saving");
    try {
      await saveFocusTest(s);
      setSave("saved");
    } catch {
      setSave("error");
    }
  }, []);

  const finish = useCallback(() => {
    const s = session.current;
    session.current = null;
    if (!s) return;
    const result = summarize(s.rts, s.falseStarts);
    setSummary(result);
    setView("result");
    void store(result);
  }, [store]);

  const start = () => {
    session.current = startSession(performance.now());
    setInterrupted(false);
    setStimulus(false);
    setFeedback("");
    setLeftMs(TEST_DURATION_MS);
    setView("running");
  };

  const onPress = useCallback(() => {
    const s = session.current;
    if (!s) return;
    const now = performance.now();
    const wasStimulus = phaseAt(s, now) === "stimulus";
    const next = press(s, now);
    session.current = next;
    setStimulus(false);
    if (next.falseStarts > s.falseStarts) setFeedback("Рано, ничего страшного");
    else if (wasStimulus) setFeedback(`${Math.round(next.rts.at(-1) ?? 0)} мс`);
  }, []);

  // Animation-frame loop: shows the stimulus, records no-responses, ends the test.
  useEffect(() => {
    if (view !== "running") return;
    let raf = 0;
    const loop = () => {
      const s = session.current;
      if (!s) return;
      const now = performance.now();
      const next = tick(s, now);
      if (next !== s) {
        session.current = next;
        setFeedback("Пропуск");
      }
      const phase = phaseAt(next, now);
      if (phase === "done") return finish();
      setStimulus(phase === "stimulus");
      setLeftMs(next.endsAt - now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [view, finish]);

  // Measure reaction time from the first frame after the stimulus is painted, not from when it
  // was scheduled. A rAF queued after commit runs at the start of the next frame (after paint).
  useLayoutEffect(() => {
    if (!stimulus) return;
    const shownFor = session.current?.stimulusAt;
    const raf = requestAnimationFrame(() => {
      const s = session.current;
      if (s && s.stimulusAt === shownFor) session.current = { ...s, stimulusAt: performance.now() };
    });
    return () => cancelAnimationFrame(raf);
  }, [stimulus]);

  // Move focus with the view so keyboard and screen-reader users are not left on <body>.
  useEffect(() => {
    if (view === "running") zoneRef.current?.focus();
    if (view === "result") resultRef.current?.focus();
  }, [view]);

  // Keyboard: Space / Enter act as a tap. Hidden tab discards the run (timing would be wrong).
  useEffect(() => {
    if (view !== "running") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " && e.key !== "Enter") return;
      // Let focused controls (e.g. «Закончить») work normally.
      if (e.target instanceof Element && e.target.closest("button, a")) return;
      e.preventDefault();
      if (!e.repeat) onPress();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        session.current = null;
        setInterrupted(true);
        setView("intro");
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [view, onPress]);

  const close = (
    <Link href="/focus/" aria-label="Закрыть тест" className="-ml-2.5 grid size-11 place-items-center rounded-full text-night-muted transition-colors active:bg-night-2">
      <X aria-hidden size={24} strokeWidth={2} />
    </Link>
  );

  if (view === "intro") {
    return (
      <Night>
        {close}
        <div className="stagger flex flex-1 flex-col items-center justify-center gap-6 text-center">
          {interrupted && (
            <p role="status" className="rounded-card bg-night-2 p-4 type-body text-night-ink">
              Тест прерван: вкладка была свёрнута. Начните заново, когда будет удобно.
            </p>
          )}
          <span aria-hidden className="grid size-40 animate-breathe place-items-center rounded-full bg-glow/15">
            <span className="size-20 rounded-full bg-glow" />
          </span>
          <div>
            <h1 className="type-display text-night-ink">Тест реакции</h1>
            <p className="mt-3 type-body text-night-muted">90 секунд. Нажимайте, как только загорится круг.</p>
          </div>
          <ul className="w-full max-w-sm divide-y divide-white/10 rounded-card bg-night-2 text-left type-body text-night-ink">
            <li className="px-4 py-3">Нажимайте в любом месте нижней зоны экрана</li>
            <li className="px-4 py-3">Не нажимайте заранее — это ошибка</li>
            <li className="px-4 py-3">На компьютере можно нажимать пробел</li>
          </ul>
        </div>
        <div className="space-y-3">
          <button type="button" className={buttonClass("primary", { full: true })} onClick={start}>
            Начать
          </button>
          <p className="text-center type-caption text-night-muted">Короткая версия менее точна, чем лабораторный тест. {DISCLAIMER}</p>
        </div>
      </Night>
    );
  }

  if (view === "running") {
    const sec = Math.ceil(leftMs / 1000);
    const progress = 1 - leftMs / TEST_DURATION_MS;
    return (
      <Night>
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12" aria-hidden>
            <div className="h-full rounded-full bg-[#5DBB7A]" style={{ width: `${progress * 100}%` }} />
          </div>
          <p className="min-h-11 content-center type-label text-night-muted tabular-nums">
            {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
          </p>
        </div>
        <div
          ref={zoneRef}
          role="button"
          tabIndex={0}
          aria-label="Зона нажатия"
          onPointerDown={(e) => {
            e.preventDefault();
            onPress();
          }}
          className="mt-4 flex flex-1 cursor-pointer touch-none select-none flex-col items-center justify-center gap-6 rounded-sheet bg-night-2/40"
        >
          <span
            aria-hidden
            className={`grid size-52 place-items-center rounded-full transition-all duration-75 ${
              stimulus ? "scale-100 bg-glow" : "scale-90 border-2 border-white/15"
            }`}
          >
            {stimulus && <span className="type-title text-white">Жми!</span>}
          </span>
          <span className="min-h-6 type-body text-night-muted">{stimulus ? "" : feedback || "Ждите…"}</span>
        </div>
        <p className="sr-only" aria-live="polite">
          {stimulus ? "Сигнал" : ""}
        </p>
        <button type="button" className={`${buttonClass("ghost", { full: true })} mt-4 !text-link-night`} onClick={finish}>
          Закончить
        </button>
      </Night>
    );
  }

  const s = summary;
  return (
    <Night>
      {close}
      <section ref={resultRef} tabIndex={-1} aria-label="Результат теста" className="flex flex-1 flex-col items-center justify-center gap-6 text-center focus:outline-none">
        {s?.score != null ? (
          <>
            <p className="type-label-caps text-night-muted">Focus Score</p>
            <ProgressRing night size={220} stroke={14} value={s.score / 100}>
              <span>
                <span className="block font-display text-[64px] leading-[64px] font-extrabold tracking-[-0.02em] text-night-ink tabular-nums">{s.score}</span>
                <span className="type-caption font-semibold text-night-muted">из 100</span>
              </span>
            </ProgressRing>
            {weekAvg !== null && s.score != null && (
              <p className="type-caption text-night-muted">
                В среднем за прошлые 7 дней: <span className="font-semibold text-night-ink tabular-nums">{weekAvg}</span>
                {s.score !== weekAvg && (
                  <span className="ml-1 tabular-nums">
                    ({s.score > weekAvg ? "+" : "−"}
                    {Math.abs(s.score - weekAvg)})
                  </span>
                )}
              </p>
            )}
            {save === "saved" && (
              <p className="inline-flex animate-drop items-center gap-2 rounded-full bg-night-2 px-4 py-2 type-label text-night-ink">
                <DropIcon size={18} /> Сохранено · новый лист для ростка
              </p>
            )}
          </>
        ) : (
          <p className="type-title text-night-ink">Мало нажатий для оценки. Попробуйте ещё раз.</p>
        )}
        {s && (
          <dl className="grid w-full grid-cols-3 gap-2">
            {[
              ["Реакция", s.medianRt != null ? `${s.medianRt} мс` : "—"],
              ["Пропуски", String(s.lapses)],
              ["Ранние", String(s.falseStarts)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-card bg-night-2 p-3">
                <dt className="type-label font-normal text-night-muted">{label}</dt>
                <dd className="mt-1 font-display text-[22px] leading-6 font-extrabold tracking-[-0.02em] text-night-ink tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="type-caption text-night-muted">Результат меняется день ото дня: с ним связаны сон и обстановка. {DISCLAIMER}</p>
        <p role="status" className="type-body text-night-ink">
          {save === "saving" && "Сохраняем…"}
          {save === "error" && (
            <>
              Не удалось сохранить.{" "}
              <button type="button" className="min-h-11 font-semibold text-link-night underline underline-offset-2" onClick={() => s && store(s)}>
                Повторить
              </button>
            </>
          )}
        </p>
      </section>
      <div className="grid gap-2">
        <Link href="/" className={buttonClass("primary", { full: true })}>
          На главную
        </Link>
        <button type="button" className={`${buttonClass("ghost", { full: true })} !text-link-night`} onClick={start}>
          Пройти ещё раз
        </button>
      </div>
    </Night>
  );
}

function Night({ children }: { children: React.ReactNode }) {
  return (
    <div className="night min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-[calc(env(safe-area-inset-top)+6px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
        {children}
      </div>
    </div>
  );
}
