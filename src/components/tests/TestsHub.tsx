"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Brain, ChevronRight, Palette, Zap, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { brainHistory } from "@/lib/brainTests";
import { cardHref } from "@/lib/libraryLinks";
import { Sparkline } from "./common";
import { Oskin } from "@/components/brand/Oskin";
import { FeatureCard, SectionHeader } from "@/components/ui/kit";

type Row = { href: string; title: string; sub: string; icon: LucideIcon; tone: string; values: number[]; unit: string };

/** Icon square tint follows what a test measures: attention = work sphere, working memory = mind sphere. */
const TEST_TONE = { attention: "bg-s-work-tint text-s-work-ink", memory: "bg-s-mind-tint text-s-mind-ink" } as const;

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
            sub: "Внимание · 90 секунд",
            icon: Zap,
            tone: TEST_TONE.attention,
            values: [...focus].sort((a, b) => a.takenAt - b.takenAt).map((t) => t.score),
            unit: "баллов фокуса",
          },
          {
            href: "/tests/stroop/",
            title: "Цвет и слово",
            sub: "Контроль внимания · 1 минута",
            icon: Palette,
            tone: TEST_TONE.attention,
            values: stroop.map((t) => t.score),
            unit: "баллов",
          },
          {
            href: "/tests/memory/",
            title: "Запомни порядок",
            sub: "Рабочая память · 1–2 минуты",
            icon: Brain,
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

  if (rows === null) return <div aria-busy="true" className="h-64 animate-pulse rounded-card bg-surface-2" />;

  return (
    <div className="space-y-8">
      <FeatureCard tone="soft" art={<Oskin stage={2} mood="focused" size={112} />}>
        <p className="type-title text-ink">Пара минут на внимание и память</p>
        <p className="mt-2 type-caption text-ink-2">Сравнивай себя с собой — лучше в одно и то же время дня.</p>
      </FeatureCard>

      <section aria-labelledby="tests-h">
        <SectionHeader id="tests-h" title="Тесты" meta={`${rows.length} теста`} />
        <ul className="space-y-3">
          {rows.map((r) => {
            const last = r.values.at(-1);
            const best = r.values.length ? Math.max(...r.values) : null;
            const Icon = r.icon;
            return (
              <li key={r.href}>
                <Link href={r.href} className="block rounded-card bg-surface e1 transition-colors active:bg-surface-3">
                  <span className="flex min-h-16 items-center gap-3 px-4 py-3">
                    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-field ${r.tone}`}>
                      <Icon size={22} strokeWidth={2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block type-body-strong text-ink">{r.title}</span>
                      <span className="block type-caption text-muted">{r.sub}</span>
                    </span>
                    <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />
                  </span>
                  {last !== undefined ? (
                    <span className="mx-4 flex items-end justify-between gap-3 border-t border-line pt-3 pb-4">
                      <span>
                        <span className="flex items-baseline gap-1 text-ink">
                          <span className="type-stat-s">{last}</span>
                          <span className="type-caption font-semibold text-muted">{r.unit}</span>
                        </span>
                        <span className="mt-1 block type-caption text-muted">
                          Лучший {best} · попыток {r.values.length}
                        </span>
                      </span>
                      <Sparkline values={r.values} label={`${r.title}, последние результаты`} night={false} width={120} height={44} />
                    </span>
                  ) : (
                    <span className="mx-4 block border-t border-line pt-3 pb-4 type-label text-[15px] text-accent-text">Пройти первый раз</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="type-caption text-muted">
        Это короткие версии классических тестов. Шкалы наши, а результаты растут от повторов, поэтому сравнивай себя с собой.{" "}
        <a href={cardHref("focus-test")} className="font-semibold text-accent-text underline">
          Как это работает
        </a>
      </p>
    </div>
  );
}
