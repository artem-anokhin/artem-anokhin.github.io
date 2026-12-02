"use client";

import { Brain, Check, ClipboardCheck, Lightbulb, Timer, type LucideIcon } from "lucide-react";
import { List, Row, SectionHeader, buttonClass } from "@/components/ui/kit";
import { cardHref } from "@/lib/libraryLinks";
import { START_DAYS, sessionFor, startPlan, type StartInfo } from "@/lib/start";

/** Done row: steppe square with a deep-green check, title muted (no strike-through). */
const DONE_ICON = "bg-steppe text-leaf-deep";

/** «Неделя старта · день N из 7»: a few small tasks a day, tuned to the onboarding answers (§7.2). */
export function StartWeek({ info, day, checkin, test, focus, testsOpen = true }: { info: StartInfo; day: number; checkin: boolean; test: boolean; focus: number; testsOpen?: boolean }) {
  const minutes = sessionFor(info);
  const tasks: { key: string; href: string; title: string; sub: string; done: boolean; icon: LucideIcon; tint: string }[] = [
    { key: "checkin", href: "/checkin/", title: "Минутка", sub: "Отметить день · 1 минута", done: checkin, icon: ClipboardCheck, tint: "bg-s-activity-tint text-s-activity-ink" },
    ...(testsOpen ? [{ key: "test", href: "/tests/", title: "Разминка для ума", sub: "Тест реакции или мини-тест", done: test, icon: Brain, tint: "bg-s-mind-tint text-s-mind-ink" }] : []),
    {
      key: "focus",
      href: "/focus/",
      title: `Тихий заход · ${minutes} минут`,
      sub: focus ? `Сегодня ${focus} мин` : "Одна задача, телефон в сторону",
      done: focus >= minutes,
      icon: Timer,
      tint: "bg-s-work-tint text-s-work-ink",
    },
  ];
  const tip = startPlan(info)[0]!;
  const retest = day >= START_DAYS - 1;

  return (
    <section aria-labelledby="start-h">
      <SectionHeader id="start-h" title="Неделя старта" meta={`День ${day} из ${START_DAYS}`} />
      <List>
        {tasks.map((t) => (
          <Row
            key={t.key}
            href={t.href}
            title={t.title}
            subtitle={t.done ? "Готово" : t.sub}
            icon={t.done ? Check : t.icon}
            iconClass={t.done ? DONE_ICON : t.tint}
            done={t.done}
            chevron={!t.done}
          />
        ))}
        {retest ? (
          <Row
            href="/tests/stroop/"
            icon={Lightbulb}
            iconClass="bg-soft text-accent-text"
            title={day === START_DAYS ? "Последний день старта" : "Сравни с точкой старта"}
            subtitle={`Пройди «Цвет и слово»${info.score !== null ? ` — на старте было ${info.score}` : ""}`}
            chevron
          />
        ) : (
          <Row
            icon={Lightbulb}
            iconClass="bg-soft text-accent-text"
            title={tip.title}
            subtitle="общий совет"
            value={
              tip.card ? (
                <a href={cardHref(tip.card)} className={`${buttonClass("ghost")} -mr-2 text-[15px]`}>
                  Почему
                </a>
              ) : undefined
            }
          />
        )}
      </List>
    </section>
  );
}
