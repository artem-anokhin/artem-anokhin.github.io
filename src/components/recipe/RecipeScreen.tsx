"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Oskin } from "@/components/brand/Oskin";
import { Badge, Card, FeatureCard, LeafProgress, List, SectionHeader, buttonClass } from "@/components/ui/kit";
import { HELP_LINES } from "@/lib/crisis";
import { db } from "@/lib/db";
import { MIN_DAYS, pairDays, topInsights, usableDays, type Insight } from "@/lib/insights";
import { METRIC_CARD, cardHref } from "@/lib/libraryLinks";

/** Three small things that help most people on a hard day. Each has a source in the library. */
const FIRST_AID = [
  { title: "Дыхание 4–6 · 1 минута", text: "Медленный выдох длиннее вдоха связан с более спокойным состоянием.", href: "/breathe/", source: "Zaccaro 2018 · Balban 2023", start: true },
  { title: "Перерыв до 10 минут", text: "Короткие перерывы связаны с бодростью и меньшей усталостью.", href: "/library/", source: "Метаанализ микроперерывов, 2022", start: false },
  { title: "Стакан воды и короткая прогулка", text: "Даже лёгкое обезвоживание связано с хуже работающим вниманием.", href: "/library/", source: "Метаанализ, Georgia Tech, 2018", start: false },
] as const;

/** «Рецепт плохого дня» (APP-DESIGN §7.13): general first aid, then what was linked to the user's better days. */
export function RecipeScreen() {
  const [state, setState] = useState<{ days: number; mine: Insight[] } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [checkins, tests] = await Promise.all([db.checkins.toArray(), db.focusTests.toArray()]);
      const pairs = pairDays(checkins, tests);
      const days = usableDays(pairs);
      const mine = days >= MIN_DAYS ? topInsights(pairs, 3) : [];
      if (alive) setState({ days, mine });
    })().catch(() => alive && setState({ days: 0, mine: [] }));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[480px]">
      <div className="flex h-14 items-center">
        <Link href="/" className={`${buttonClass("ghost")} -ml-3 gap-1 pl-2`}>
          <ChevronLeft aria-hidden /> Назад
        </Link>
      </div>

      <FeatureCard tone="apricot" className="mt-2 pb-0">
        <p className="type-label-caps text-apricot-ink">Ветка · Дерево</p>
        <h1 className="mt-2 type-display text-ink">
          Рецепт <br />
          плохого дня
        </h1>
        <div className="flex items-end gap-3">
          <p className="min-w-0 flex-1 pt-2 pb-6 type-body text-ink-2">Тяжёлые дни бывают у всех. Сначала общее, потом твоё.</p>
          <Oskin stage={3} mood="calm" prop="tea" size={96} title="Өскін с чашкой чая" className="-mb-1 shrink-0" />
        </div>
      </FeatureCard>

      <section aria-labelledby="now-title" className="mt-8">
        <SectionHeader id="now-title" title="Прямо сейчас" />
        <List aria-label="Прямо сейчас" className="[&>li+li]:before:left-[60px]">
          {FIRST_AID.map((a, i) => {
            const body = (
              <>
                <span aria-hidden className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-apricot-soft text-[15px] leading-5 font-semibold text-apricot-ink">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block type-body-strong text-ink">{a.title}</span>
                  <span className="mt-1 block type-caption text-ink-2">{a.text}</span>
                  <span className="mt-1 block type-caption text-muted">Источник: {a.source}</span>
                  {a.start && (
                    <Link href={a.href} className={`${buttonClass("secondary", { size: "compact" })} mt-3`}>
                      Начать
                    </Link>
                  )}
                </span>
              </>
            );
            return (
              <li key={a.title}>
                {a.start ? (
                  <div className="flex items-start gap-3 px-4 py-4">{body}</div>
                ) : (
                  <Link href={a.href} className="flex items-start gap-3 px-4 py-4 transition-colors duration-[120ms] active:bg-surface-3">
                    {body}
                    <ChevronRight aria-hidden size={20} className="shrink-0 self-center text-muted" />
                  </Link>
                )}
              </li>
            );
          })}
        </List>
      </section>

      <section aria-labelledby="mine-title" className="mt-8">
        <SectionHeader id="mine-title" title="Что помогало тебе" meta={state && state.mine.length > 0 ? <Badge>по {state.days} дням</Badge> : undefined} />
        {state === null ? (
          <p className="type-caption text-muted">Загружаю…</p>
        ) : state.mine.length === 0 ? (
          <Card>
            <p className="type-body text-ink-2">Появится, когда соберётся {MIN_DAYS} дней с Минуткой и тестом.</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <LeafProgress size="s" total={MIN_DAYS} done={Math.min(state.days, MIN_DAYS)} />
              <span className="type-caption font-medium text-muted">
                {Math.min(state.days, MIN_DAYS)} из {MIN_DAYS}
              </span>
            </div>
          </Card>
        ) : (
          <List inset="none" aria-label="Что помогало тебе">
            {state.mine.map((ins) => {
              const card = METRIC_CARD[ins.metric.key];
              return (
                <li key={ins.metric.key} className="px-4 pt-4 pb-2">
                  <p className="type-body text-ink">{ins.text}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 type-caption text-muted">
                    связано · {ins.days} дн. · {ins.strength}
                    {card ? (
                      <Link href={cardHref(card)} className={`${buttonClass("ghost")} -ml-1 px-2`}>
                        Почему так
                      </Link>
                    ) : (
                      <span aria-hidden className="block h-2" />
                    )}
                  </p>
                </li>
              );
            })}
          </List>
        )}
      </section>

      <Card as="aside" className="mt-6" aria-labelledby="help-title">
        <p id="help-title" className="type-body-strong text-ink">
          Если совсем тяжело — поговори с человеком
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2">
          {HELP_LINES.map((l) => (
            <a
              key={l.phone}
              href={`tel:${l.phone}`}
              aria-label={`${l.phone}, ${l.label}`}
              className="inline-flex h-11 min-w-16 items-center justify-center rounded-full bg-apricot-soft px-5 type-body-strong text-apricot-ink"
            >
              {l.phone}
            </a>
          ))}
          <span className="type-caption text-ink-2">или психолог твоего вуза</span>
        </p>
      </Card>

      {/* The disclaimer under the screen comes from AppShell. */}
    </div>
  );
}
