"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Swords, X } from "lucide-react";
import { challengeVerdict, parseChallenge, shareChallenge } from "@/lib/challenge";
import { getProfile } from "@/lib/settings";
import { getStart } from "@/lib/start";
import { STROOP_COLORS, brainHistory, nowMs, saveBrainTest, scoreStroop, stroopTrials, type StroopAnswer, type StroopColor, type StroopSummary, type StroopTrial } from "@/lib/brainTests";
import { cardHref } from "@/lib/libraryLinks";
import { tap } from "@/lib/haptics";
import { btnNight, btnNightGhost } from "@/components/ui/controls";
import { NightShell, Sparkline } from "./common";
import { OskinHead } from "@/components/brand/Oskin";

type View = { kind: "intro" } | { kind: "run" } | { kind: "result"; s: StroopSummary | null; prev: number[] };

/** «Цвет и слово»: tap the INK colour, not the word (Stroop task, docs/sources.md). */
export function StroopTest() {
  const [view, setView] = useState<View>({ kind: "intro" });
  const [i, setI] = useState(0);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const [trials, setTrials] = useState<StroopTrial[]>(() => stroopTrials());
  const answers = useRef<StroopAnswer[]>([]);
  const shownAt = useRef(0);
  const [vs, setVs] = useState<number | null>(null);
  const [guest, setGuest] = useState(false);
  const [startScore, setStartScore] = useState<number | null>(null);
  const [shareStatus, setShareStatus] = useState<"" | "copied" | "error">("");

  useEffect(() => {
    const read = (guestNow: boolean) => {
      setGuest(guestNow);
      setVs(parseChallenge(window.location.search));
    };
    getProfile()
      .then((p) => read(!p))
      .catch(() => read(true));
    getStart()
      .then((st) => setStartScore(st?.score ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (view.kind !== "run") return;
    document.documentElement.dataset.immersive = "1";
    return () => {
      delete document.documentElement.dataset.immersive;
    };
  }, [view.kind]);

  useEffect(() => {
    if (view.kind === "run") shownAt.current = nowMs();
  }, [view.kind, i]);

  function start() {
    setTrials(stroopTrials());
    busy.current = false;
    answers.current = [];
    setI(0);
    setView({ kind: "run" });
  }

  const busy = useRef(false);

  async function answer(c: StroopColor) {
    if (busy.current) return; // a fast second tap must not answer twice or save twice
    const trial = trials[i]!;
    answers.current.push({ trial, answer: c, rt: nowMs() - shownAt.current });
    const ok = c === trial.ink;
    setFlash(ok ? "ok" : "bad");
    tap("light");
    setTimeout(() => setFlash(null), 150);
    if (i + 1 < trials.length) return setI(i + 1);
    busy.current = true;
    const s = scoreStroop(answers.current);
    const prev = (await brainHistory("stroop").catch(() => [])).map((r) => r.score);
    if (s) await saveBrainTest({ kind: "stroop", score: s.score, accuracy: s.accuracy, medianRt: s.medianRt, ...(s.interference !== null ? { interference: s.interference } : {}) }).catch(() => null);
    setView({ kind: "result", s, prev: s ? [...prev, s.score] : prev });
  }

  const close = (
    <Link href={guest ? "/welcome/" : "/tests/"} aria-label="Закрыть тест" className="grid size-11 place-items-center rounded-full bg-night-2 text-night-ink transition-colors active:bg-white/20">
      <X aria-hidden size={22} />
    </Link>
  );

  if (view.kind === "intro") {
    return (
      <NightShell>
        {close}
        <div className="stagger flex flex-1 flex-col items-center justify-center-safe gap-6 text-center">
          <OskinHead mood="focused" size={72} />
          <p aria-hidden className="font-display text-[44px] leading-none font-extrabold tracking-[-0.02em]" style={{ color: STROOP_COLORS.find((c) => c.key === "blue")?.ink }}>
            КРАСНЫЙ
          </p>
          {vs !== null && (
            <p className="inline-flex items-center gap-2 rounded-full bg-night-2 px-4 py-2 type-caption font-semibold text-night-ink" role="status">
              <Swords aria-hidden size={18} /> Тебя вызвали: у друга {vs}. Сможешь больше?
            </p>
          )}
          <div>
            <h1 className="type-display text-night-ink">Цвет и слово</h1>
            <p className="mt-3 type-body text-night-muted">
              Нажимай <b className="text-night-ink">цвет букв</b>, а не то, что написано. Здесь правильно — «Синий». {trials.length} слов, около минуты.
            </p>
          </div>
          <ul className="w-full max-w-sm divide-y divide-white/10 overflow-hidden rounded-card bg-night-2 text-left type-caption text-night-ink">
            <li className="px-4 py-3">Отвечай быстро, но точно</li>
            <li className="px-4 py-3">Если плохо различаешь цвета, этот тест может быть неудобным</li>
          </ul>
        </div>
        <div className="space-y-3">
          <button type="button" className={`${btnNight} w-full`} onClick={start}>
            Начать
          </button>
          <p className="text-center type-caption text-night-muted">
            Классический тест Струпа: избирательное внимание и торможение лишних реакций. Шкала наша, сравнивай себя с собой.{" "}
            <a href={cardHref("stroop")} className="font-semibold text-link-night underline">
              Подробнее
            </a>
          </p>
        </div>
      </NightShell>
    );
  }

  if (view.kind === "run") {
    const t = trials[i]!;
    const word = STROOP_COLORS.find((c) => c.key === t.word)!;
    const ink = STROOP_COLORS.find((c) => c.key === t.ink)!;
    return (
      <NightShell>
        <div className="flex items-center justify-between">
          {close}
          <span className="type-label text-night-muted tabular-nums" aria-live="off">
            {i + 1} / {trials.length}
          </span>
        </div>
        <div className={`flex flex-1 items-center justify-center rounded-feature transition-colors ${flash === "bad" ? "bg-red/15" : flash === "ok" ? "bg-white/4" : ""}`}>
          <p key={i} className="animate-pop font-display text-[48px] leading-none font-extrabold tracking-[-0.02em]" style={{ color: ink.ink }} aria-label={`Слово ${word.label}, цвет букв — выбери`}>
            {word.word}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3" role="group" aria-label="Цвет букв">
          {STROOP_COLORS.map((c) => (
            <button key={c.key} type="button" onClick={() => answer(c.key)} className="btn btn-night min-h-16 w-full gap-2">
              <span aria-hidden className="size-5 rounded-full" style={{ background: c.ink }} />
              {c.label}
            </button>
          ))}
        </div>
      </NightShell>
    );
  }

  const { s, prev } = view;
  return (
    <NightShell>
      {close}
      <div className="flex flex-1 flex-col items-center justify-center-safe gap-5 text-center" role="status">
        {s ? (
          <>
            <p className="type-label text-night-muted">Результат</p>
            <p className="stat type-stat text-[64px] leading-none text-night-ink">{s.score}</p>
            {vs !== null && <p className="-mt-2 type-title text-night-ink">{challengeVerdict(s.score, vs)}</p>}
            {vs === null && startScore !== null && (
              <p className="-mt-2 max-w-sm type-caption text-night-muted">
                Точка старта: <b className="text-night-ink tabular-nums">{startScore}</b> → сейчас <b className="text-night-ink tabular-nums">{s.score}</b>
                {s.score > startScore ? ` (+${s.score - startScore})` : ""}. Разминка была короче, сравнение примерное.
              </p>
            )}
            <dl className="grid w-full max-w-sm grid-cols-3 gap-2">
              {[
                ["Точность", `${Math.round(s.accuracy * 100)}%`],
                ["Медиана", `${s.medianRt} мс`],
                ["Помеха", s.interference === null ? "—" : `${s.interference > 0 ? "+" : ""}${s.interference} мс`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-field bg-night-2 p-3">
                  <dt className="type-label font-normal text-night-muted">{k}</dt>
                  <dd className="mt-0.5 type-body-strong text-night-ink tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="max-w-sm type-caption text-night-muted">«Помеха» — насколько медленнее ты отвечаешь, когда слово и цвет не совпадают. Меньше — лучше.</p>
            {prev.length >= 2 && <Sparkline values={prev} label="Ваши результаты «Цвет и слово»" />}
            <p className="type-caption text-night-muted">Шкала наша, не клиническая. Не является медицинской консультацией.</p>
          </>
        ) : (
          <p className="type-body text-night-ink">Слишком мало ответов для результата. Попробуй ещё раз.</p>
        )}
      </div>
      <div className="grid gap-2">
        {s && guest && (
          <div className="rounded-card bg-night-2 p-4 text-left">
            <p className="type-caption text-night-ink">Результат не сохранён: мы храним данные только после твоего согласия, и только на этом телефоне.</p>
            <Link href="/welcome/" className={`${btnNight} mt-3 w-full`}>
              Следить за прогрессом
            </Link>
          </div>
        )}
        {s && (
          <button
            type="button"
            className={`${guest ? btnNightGhost : btnNight} w-full gap-2`}
            onClick={async () => {
              const r = await shareChallenge(s.score);
              setShareStatus(r === "copied" ? "copied" : r === "error" ? "error" : "");
            }}
          >
            <Swords aria-hidden size={18} /> Вызвать друга
          </button>
        )}
        {shareStatus && (
          <p role="status" className="text-center type-caption text-night-muted">
            {shareStatus === "copied" ? "Ссылка скопирована — отправьте её другу" : "Не получилось поделиться"}
          </p>
        )}
        <button type="button" className={`${btnNightGhost} w-full`} onClick={start}>
          Ещё раз
        </button>
        {!guest && (
          <Link href="/tests/" className={`${btnNightGhost} w-full`}>
            Все тесты
          </Link>
        )}
      </div>
    </NightShell>
  );
}
