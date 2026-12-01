"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brain, ChevronRight, Palette, Zap } from "lucide-react";
import { db } from "@/lib/db";
import { brainHistory } from "@/lib/brainTests";
import { cardHref } from "@/lib/libraryLinks";
import { Sparkline } from "./common";
import { LEAF, TONE, type Tone } from "@/components/library/tones";

type Row = { href: string; title: string; sub: string; icon: React.ReactNode; tone: Tone; values: number[]; unit: string };

/**
 * Card tone follows what a test measures, never decoration: attention (focus sphere) = soft blue,
 * working memory (mind sphere) = steppe green. Night is reserved for the test screens themselves.
 */
const TEST_TONE = { attention: "soft", memory: "steppe" } as const satisfies Record<string, Tone>;

/** «Мини-тесты»: three short attention/memory tests with your own trend (no norms). */
export function TestsHub() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([db.focusTests.toArray(), brainHistory("stroop"), brainHistory("span")])
      .then(([focus, stroop, span]) => {
        if (!alive) return;
        setRows([
          {
            href: "/test/",
            title: "Тест реакции",
            sub: "Устойчивость внимания · 90 секунд",
            icon: <Zap aria-hidden size={20} />,
            tone: TEST_TONE.attention,
            values: [...focus].sort((a, b) => a.takenAt - b.takenAt).map((t) => t.score),
            unit: "баллов фокуса",
          },
          {
            href: "/tests/stroop/",
            title: "Цвет и слово",
            sub: "Контроль внимания · 1 минута",
            icon: <Palette aria-hidden size={20} />,
            tone: TEST_TONE.attention,
            values: stroop.map((t) => t.score),
            unit: "баллов",
          },
          {
            href: "/tests/memory/",
            title: "Запомни порядок",
            sub: "Рабочая память · 1–2 минуты",
            icon: <Brain aria-hidden size={20} />,
            tone: TEST_TONE.memory,
            values: span.map((t) => t.score),
            unit: "в ряд",
          },
        ]);
      })
      .catch(() => alive && setRows([]));
    return () => {
      alive = false;
    };
  }, []);

  if (rows === null) return <div aria-busy="true" className="h-64 animate-pulse rounded-[24px] bg-soft" />;

  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {rows.map((r) => {
          const last = r.values.at(-1);
          const best = r.values.length ? Math.max(...r.values) : null;
          const night = r.tone === "night";
          const tone = TONE[r.tone];
          const muted = night ? "text-night-muted" : "text-ink/75";
          return (
            <li key={r.href}>
              <Link href={r.href} className={`pressable block rounded-[24px] p-4 ${tone.fill} ${night ? "text-night-ink" : "text-ink"}`}>
                <div className="flex items-center gap-3">
                  <span className={`grid size-11 shrink-0 place-items-center ${LEAF} ${night ? "bg-night-2 text-night-ink" : `bg-surface ${tone.ink}`}`}>{r.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[17px] font-bold">{r.title}</span>
                    <span className={`block text-[13px] ${muted}`}>{r.sub}</span>
                  </span>
                  <ChevronRight aria-hidden size={20} className={muted} />
                </div>
                {last !== undefined ? (
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="font-display text-[28px] leading-none font-black tabular-nums">
                        {last}
                        <span className={`ml-1 font-sans text-[13px] font-semibold ${muted}`}>{r.unit}</span>
                      </p>
                      <p className={`mt-1 text-[13px] ${muted}`}>
                        Лучший: {best} · попыток: {r.values.length}
                      </p>
                    </div>
                    <Sparkline values={r.values} label={`${r.title}, последние результаты`} night={night} width={140} height={44} />
                  </div>
                ) : (
                  <p className={`mt-3 text-[15px] font-semibold ${night ? "text-link-night" : tone.ink}`}>Пройти первый раз</p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="px-1 text-[13px] text-muted">
        Это короткие версии классических тестов. Шкалы наши, а результаты растут от повторов, поэтому сравнивай себя с собой, лучше в одно и то же время дня.{" "}
        <a href={cardHref("focus-test")} className="text-link underline">
          Как это работает
        </a>
        . Не является медицинской консультацией.
      </p>
    </div>
  );
}
