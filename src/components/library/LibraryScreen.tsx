"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Apple, ChevronDown, Coffee, ExternalLink, Moon, Smartphone, Sparkles, type LucideIcon } from "lucide-react";
import { CARDS, type CardId, type KnowledgeCard, type Topic } from "@/lib/library";
import { Chip, List, SectionHeader } from "@/components/ui/kit";

/** Topic look: lucide icon in its sphere tint (§5.2: icons only inside sphere squares). */
const TOPIC_STYLE: Record<Topic, { icon: LucideIcon; tint: string; ink: string }> = {
  Сон: { icon: Moon, tint: "bg-s-sleep-tint", ink: "text-s-sleep-ink" },
  Кофеин: { icon: Coffee, tint: "bg-s-caffeine-tint", ink: "text-s-caffeine-ink" },
  "Питание и вода": { icon: Apple, tint: "bg-s-food-tint", ink: "text-s-food-ink" },
  "Движение и стресс": { icon: Activity, tint: "bg-s-activity-tint", ink: "text-s-activity-ink" },
  "Перерывы и телефон": { icon: Smartphone, tint: "bg-s-work-tint", ink: "text-s-work-ink" },
  "Как работает FocusAI": { icon: Sparkles, tint: "bg-s-mind-tint", ink: "text-s-mind-ink" },
};

const TOPICS: Topic[] = ["Сон", "Кофеин", "Питание и вода", "Движение и стресс", "Перерывы и телефон", "Как работает FocusAI"];

function SourceLink({ name, url }: { name: string; url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost -ml-3 h-11 min-h-11 gap-1.5 px-3 text-[15px] leading-5">
      Источник: {name}
      <ExternalLink aria-hidden size={16} />
      <span className="sr-only"> (откроется в новой вкладке)</span>
    </a>
  );
}

/** One knowledge card as an accordion row: sphere square, title, chevron; body and source inside. */
function Card({ card, highlighted }: { card: KnowledgeCard; highlighted: boolean }) {
  const st = TOPIC_STYLE[card.topic];
  const Icon = st.icon;
  return (
    <li className={highlighted ? "rounded-card outline-3 outline-offset-2 outline-focus-ring" : undefined}>
      <details id={card.id} className="group scroll-mt-6">
        <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors active:bg-surface-3 [&::-webkit-details-marker]:hidden">
          <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-field ${st.tint} ${st.ink}`}>
            <Icon size={22} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1 type-body-strong text-ink">{card.title}</span>
          <ChevronDown aria-hidden size={20} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-3 pr-4 pb-3 pl-[68px] type-body text-ink-2">
          <p className="text-ink">{card.summary}</p>
          {card.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {card.tryThis && (
            <p>
              <span className="font-semibold text-leaf-deep">Попробуй: </span>
              {card.tryThis}
            </p>
          )}
          <p className="type-caption text-muted">Надёжность данных: {card.evidence}</p>
          <ul>
            {card.sources.map((s) => (
              <li key={s.url}>
                <SourceLink name={s.name} url={s.url} />
              </li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}

export function LibraryScreen() {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [target, setTarget] = useState<CardId | null>(null);
  const [unknown, setUnknown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const pending = useRef<CardId | null>(null);

  // Deep links: /library/#card-id opens, scrolls to and focuses the card.
  useEffect(() => {
    const open = () => {
      let id = "";
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        id = "\u0000"; // malformed percent-encoding → treated as unknown
      }
      if (!id) {
        setUnknown(false);
        return;
      }
      const card = CARDS.find((c) => c.id === id);
      setUnknown(!card);
      if (!card) return;
      pending.current = card.id;
      setTopic(null); // a filter must not hide the target
      setTarget(card.id);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setTarget(null), 2000);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => {
      window.removeEventListener("hashchange", open);
      clearTimeout(timer.current);
    };
  }, []);

  // Runs after the list (without a filter) is committed, so the target element exists.
  useEffect(() => {
    const id = pending.current;
    if (!id || topic !== null) return;
    const el = document.getElementById(id) as HTMLDetailsElement | null;
    if (!el) return;
    pending.current = null;
    el.open = true;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
    el.querySelector("summary")?.focus({ preventScroll: true });
  }, [target, topic]);

  const shown = topic ? [topic] : TOPICS;

  return (
    <div className="mt-4 space-y-8">
      {unknown && (
        <p role="status" className="type-caption text-muted">
          Такой карточки нет. Вот все материалы.
        </p>
      )}
      <div role="group" aria-label="Темы" className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
        {[null, ...TOPICS].map((t) => {
          const on = topic === t;
          const st = t ? TOPIC_STYLE[t] : null;
          const Icon = st?.icon;
          return (
            <Chip key={t ?? "all"} selected={on} onClick={() => setTopic(t)} className="snap-start">
              {Icon && <Icon aria-hidden size={16} strokeWidth={2} className={on ? undefined : st?.ink} />}
              {t ?? "Все"}
            </Chip>
          );
        })}
      </div>

      {shown.map((t) => {
        const cards = CARDS.filter((c) => c.topic === t);
        return (
          <section key={t} aria-labelledby={`topic-${t}`}>
            <SectionHeader id={`topic-${t}`} title={t} meta={cards.length ? String(cards.length) : undefined} />
            {cards.length === 0 ? (
              <p className="type-body text-muted">В этой теме пока нет карточек.</p>
            ) : (
              <List>
                {cards.map((c) => (
                  <Card key={c.id} card={c} highlighted={target === c.id} />
                ))}
              </List>
            )}
          </section>
        );
      })}
    </div>
  );
}
