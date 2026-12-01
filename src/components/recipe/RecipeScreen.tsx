"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Oskin } from "@/components/brand/Oskin";
import { CrisisCard } from "@/components/CrisisCard";
import { db } from "@/lib/db";
import { MIN_DAYS, pairDays, topInsights, usableDays, type Insight } from "@/lib/insights";
import { METRIC_CARD, cardHref } from "@/lib/libraryLinks";

/** Three small things that help most people on a hard day. Each has a source in the library. */
const FIRST_AID = [
  { title: "Дыхание 4–6 · 1 минута", text: "Медленный выдох длиннее вдоха связан с более спокойным состоянием.", href: "/breathe/", source: "Zaccaro 2018 · Balban 2023" },
  { title: "Перерыв до 10 минут", text: "Короткие перерывы связаны с бодростью и меньшей усталостью.", href: "/library/", source: "Метаанализ микроперерывов, 2022" },
  { title: "Стакан воды и короткая прогулка", text: "Даже лёгкое обезвоживание связано с хуже работающим вниманием.", href: "/library/", source: "Метаанализ, Georgia Tech, 2018" },
] as const;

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
    <div className="mx-auto max-w-xl px-4 pb-28 pt-6">
      <section className="rounded-[28px] bg-steppe px-5 pt-5 pb-3">
        <p className="text-[12px] font-semibold tracking-[0.08em] text-leaf-deep uppercase">Ветка «Дерево»</p>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="title mt-1 text-[30px]">Рецепт плохого дня</h1>
            <p className="mt-2 text-[15px] text-ink">Тяжёлые дни бывают у всех. Здесь то, что может помочь — сначала общее, потом твоё.</p>
          </div>
          <Oskin stage={3} mood="tired" prop="tea" size={120} title="Өскін с чашкой чая" />
        </div>
      </section>

      <h2 className="font-display mt-8 text-[20px] font-bold">Прямо сейчас</h2>
      <ol className="mt-3 grid gap-3">
        {FIRST_AID.map((a, i) => (
          <li key={a.title}>
            <Link href={a.href} className="pressable flex gap-4 rounded-[22px] bg-surface p-4">
              <span aria-hidden className="font-display grid size-10 shrink-0 place-items-center rounded-full bg-leaf text-[17px] font-bold text-white">
                {i + 1}
              </span>
              <span>
                <span className="block text-[17px] font-semibold text-ink">{a.title}</span>
                <span className="block text-[14px] text-muted">{a.text}</span>
                <span className="mt-1 block text-[12px] text-muted">Источник: {a.source}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="font-display mt-8 text-[20px] font-bold">Что связано с твоими лучшими днями</h2>
      {state === null ? (
        <p className="mt-3 text-[15px] text-muted">Загружаю…</p>
      ) : state.mine.length === 0 ? (
        <div className="mt-3 rounded-[22px] bg-soft p-4">
          <p className="text-[15px] text-ink">
            Появится, когда соберётся {MIN_DAYS} дней с Минуткой и тестом. Сейчас: {state.days} из {MIN_DAYS}.
          </p>
        </div>
      ) : (
        <ul className="mt-3 grid gap-3">
          {state.mine.map((ins) => {
            const card = METRIC_CARD[ins.metric.key];
            return (
              <li key={ins.metric.key} className="rounded-[22px] bg-surface p-4">
                <p className="text-[16px] text-ink">{ins.text}</p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded-full bg-fill px-2.5 py-0.5 font-semibold text-muted">
                    связано · {ins.days} дн. · {ins.strength}
                  </span>
                  {card && (
                    <Link href={cardHref(card)} className="font-semibold text-link underline underline-offset-2">
                      Почему так
                    </Link>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="font-display mt-8 text-[20px] font-bold">Если совсем тяжело</h2>
      <div className="mt-3">
        <CrisisCard />
      </div>
      <p className="mt-6 text-center text-[12px] text-muted">Не является медицинской консультацией.</p>
    </div>
  );
}
