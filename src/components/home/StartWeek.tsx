"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Brain, Check, ClipboardCheck, Lightbulb, Timer } from "lucide-react";
import { cardHref } from "@/lib/libraryLinks";
import { START_DAYS, sessionFor, startPlan, type StartInfo } from "@/lib/start";

/** «Неделя старта · день N из 7»: three small tasks a day, tuned to the onboarding answers. */
export function StartWeek({ info, day, checkin, test, focus, testsOpen = true }: { info: StartInfo; day: number; checkin: boolean; test: boolean; focus: number; testsOpen?: boolean }) {
  const minutes = sessionFor(info);
  const tasks = [
    { key: "checkin", href: "/checkin/", title: "Минутка", sub: "Отметить день · 1 минута", done: checkin, icon: <ClipboardCheck aria-hidden size={18} />, tint: "#4FA36A" },
    ...(testsOpen
      ? [{ key: "test", href: "/tests/", title: "Разминка для ума", sub: "Тест реакции или мини-тест", done: test, icon: <Brain aria-hidden size={18} />, tint: "#EE8A4D" }]
      : []),
    { key: "focus", href: "/focus/", title: `Тихий заход · ${minutes} минут`, sub: focus ? `Сегодня ${focus} мин` : "Одна задача, телефон в сторону", done: focus >= minutes, icon: <Timer aria-hidden size={18} />, tint: "#2F4FB0" },
  ];
  const done = tasks.filter((t) => t.done).length;
  const tip = startPlan(info)[0]!;

  return (
    <section aria-labelledby="start-h" className="rounded-3xl bg-surface p-2 pb-1">
      <div className="flex items-center justify-between gap-3 px-3 pt-2">
        <div>
          <h2 id="start-h" className="font-display text-[19px] font-bold text-ink">
            Неделя старта
          </h2>
          <p className="text-[15px] text-muted">
            День {day} из {START_DAYS} · {done === tasks.length ? "день выполнен" : `сделано ${done} из ${tasks.length}`}
          </p>
        </div>
        <span aria-hidden className="flex gap-1">
          {Array.from({ length: START_DAYS }, (_, i) => (
            <span key={i} className={`size-2 rounded-full ${i < day - 1 ? "bg-accent/45" : i === day - 1 ? "bg-accent" : "bg-fill-strong"}`} />
          ))}
        </span>
      </div>
      <ul className="mt-3 grid gap-2">
        {tasks.map((t) => (
          <li key={t.key}>
            <Link
              href={t.href}
              className={`flex min-h-[60px] items-center gap-3 rounded-[20px] px-3 py-2 transition-colors active:bg-pressed ${t.done ? "bg-steppe" : "bg-bg"}`}
            >
              <LeafIcon color={t.tint} done={t.done}>
                {t.done ? <Check aria-hidden size={18} strokeWidth={2.8} /> : t.icon}
              </LeafIcon>
              <span className="min-w-0 flex-1">
                <span className={`block text-[17px] font-medium ${t.done ? "text-leaf-deep" : "text-ink"}`}>{t.title}</span>
                <span className="block text-[13px] text-muted">{t.done ? "Готово" : t.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-2 px-3 pt-3 pb-3 text-[15px] text-ink">
        <Lightbulb aria-hidden size={16} className="mt-0.5 shrink-0 text-orange" />
        <span>
          {day >= START_DAYS - 1 ? (
            <>
              {day === START_DAYS ? "Последний день старта. " : ""}Пройдите{" "}
              <Link href="/tests/stroop/" className="text-link underline underline-offset-2">
                «Цвет и слово»
              </Link>{" "}
              и сравните с точкой старта{info.score !== null ? ` (${info.score})` : ""}.
            </>
          ) : (
            <>
              {tip.title}.{" "}
              {tip.card && (
                <a href={cardHref(tip.card)} className="text-link underline underline-offset-2">
                  Почему
                </a>
              )}
            </>
          )}
        </span>
      </p>
    </section>
  );
}

/** 40px leaf-drop: tinted outline when open, filled leaf-green with a check when done. */
function LeafIcon({ color, done, children }: { color: string; done: boolean; children: ReactNode }) {
  return (
    <span aria-hidden className="relative grid size-10 shrink-0 place-items-center">
      <span
        className="absolute inset-0 -rotate-45 rounded-[50%_50%_50%_8px]"
        style={done ? { background: "#4FA36A" } : { background: `color-mix(in srgb, ${color} 16%, white)`, boxShadow: `inset 0 0 0 1.5px ${color}` }}
      />
      <span className="relative" style={{ color: done ? "#fff" : color }}>
        {children}
      </span>
    </span>
  );
}
