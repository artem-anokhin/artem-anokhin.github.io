"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { LeafProgress } from "@/components/ui/kit";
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
    <div className="mx-auto max-w-[480px] space-y-3">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="Назад" className="grid size-10 place-items-center rounded-full bg-chip text-ink">
          <ChevronLeft aria-hidden size={22} />
        </Link>
        <h1 className="text-[13px] font-bold text-muted">Рецепт плохого дня</h1>
        <span className="size-10" />
      </div>
      <div>
        <p className="type-display text-ink">Тяжёлый день? Давай мягко.</p>
        <p className="mt-1 text-[14px] font-semibold text-muted">Три шага. Можно остановиться на любом.</p>
      </div>

      <Link href="/breathe/" className="glass pressable flex items-center gap-3 p-4 text-ink">
        <b aria-hidden className="w-6 text-[22px] font-extrabold">1</b>
        <span className="min-w-0 flex-1">
          <span className="block type-body-strong">Подыши минуту</span>
          <span className="block text-[13px] text-muted">Вдох 4, выдох 6 · {FIRST_AID[0].source}</span>
        </span>
        <span className="rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-on-ink">Начать</span>
      </Link>

      <section aria-labelledby="mine-title" className="glass p-4">
        <div className="flex gap-3">
          <b aria-hidden className="w-6 text-[22px] font-extrabold">2</b>
          <div>
            <h2 id="mine-title" className="type-body-strong text-ink">
              Что помогало именно тебе
            </h2>
            <p className="text-[13px] text-muted">{state && state.mine.length > 0 ? `Из твоих дней · по ${state.days} дням` : "Пока общее — твоё появится позже"}</p>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5">
          {state === null ? (
            <li className="type-caption text-muted">Загружаю…</li>
          ) : state.mine.length > 0 ? (
            state.mine.map((ins) => {
              const card = METRIC_CARD[ins.metric.key];
              return (
                <li key={ins.metric.key} className="rounded-2xl bg-surface-solid px-3.5 py-3">
                  <p className="text-[14px] font-bold text-ink">{ins.text}</p>
                  <p className="text-[12px] text-muted">
                    связано · {ins.days} дн. · {ins.strength}
                    {card && (
                      <>
                        {" · "}
                        <Link href={cardHref(card)} className="font-bold text-accent-text">
                          Почему так
                        </Link>
                      </>
                    )}
                  </p>
                </li>
              );
            })
          ) : (
            <>
              {FIRST_AID.slice(1).map((a) => (
                <li key={a.title} className="rounded-2xl bg-surface-solid px-3.5 py-3">
                  <p className="text-[14px] font-bold text-ink">{a.title}</p>
                  <p className="text-[12px] text-muted">
                    {a.text} Источник: {a.source}
                  </p>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 px-1 pt-1">
                <LeafProgress size="s" total={MIN_DAYS} done={Math.min(state.days, MIN_DAYS)} />
                <span className="text-[12px] font-medium text-muted">
                  твоё: {Math.min(state.days, MIN_DAYS)} из {MIN_DAYS} дней
                </span>
              </li>
            </>
          )}
        </ul>
      </section>

      <aside aria-labelledby="help-title" className="card-dark p-[18px]">
        <div className="flex gap-3">
          <b aria-hidden className="w-6 text-[22px] font-extrabold">3</b>
          <div>
            <p id="help-title" className="text-[16px] font-extrabold">
              Если совсем тяжело
            </p>
            <p className="text-[13px] text-dark-muted">Ты не один. Позвони или напиши.</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {HELP_LINES.map((l) => (
            <a key={l.phone} href={`tel:${l.phone}`} aria-label={`${l.phone}, ${l.label}`} className="btn btn-light btn-compact">
              {l.phone}
            </a>
          ))}
        </div>
        <p className="btn btn-night btn-compact mt-2 w-full cursor-default">или психолог твоего вуза</p>
      </aside>

      {/* The disclaimer under the screen comes from AppShell. */}
    </div>
  );
}
