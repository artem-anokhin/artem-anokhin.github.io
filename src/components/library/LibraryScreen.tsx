"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Apple, ChevronDown, Coffee, ExternalLink, Moon, Smartphone, Sparkles, type LucideIcon } from "lucide-react";
import { CARDS, type CardId, type KnowledgeCard, type Topic } from "@/lib/library";
import { TONE, type Tone } from "./tones";

/** Topic look: icon + brand tone (book spine, chip, badge). */
const TOPIC_STYLE: Record<Topic, { icon: LucideIcon; tone: Tone }> = {
  Сон: { icon: Moon, tone: "soft" },
  Кофеин: { icon: Coffee, tone: "apricot" },
  "Питание и вода": { icon: Apple, tone: "apricot" },
  "Движение и стресс": { icon: Activity, tone: "steppe" },
  "Перерывы и телефон": { icon: Smartphone, tone: "steppe" },
  "Как работает FocusAI": { icon: Sparkles, tone: "night" },
};

const TOPICS: Topic[] = ["Сон", "Кофеин", "Питание и вода", "Движение и стресс", "Перерывы и телефон", "Как работает FocusAI"];

const chip = "pressable inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors";

/** One knowledge card as a «книга на полке»: coloured spine, title, always-visible source badge. */
function Card({ card, highlighted }: { card: KnowledgeCard; highlighted: boolean }) {
  const tone = TONE[TOPIC_STYLE[card.topic].tone];
  const Icon = TOPIC_STYLE[card.topic].icon;
  const first = card.sources[0];
  return (
    <article
      className={`flex overflow-hidden rounded-[22px] border border-line bg-surface ${highlighted ? "outline-3 outline-offset-2 outline-accent" : ""}`}
    >
      <span aria-hidden className={`w-3 shrink-0 ${tone.spine}`} />
      <div className="min-w-0 flex-1">
        <details id={card.id} className="group scroll-mt-6">
          <summary className="flex min-h-[60px] cursor-pointer list-none items-start gap-3 px-4 pt-4 pb-2 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[16px] leading-snug font-bold text-ink">{card.title}</span>
              <span className="mt-1 block text-[14px] leading-snug text-muted">{card.summary}</span>
            </span>
            <ChevronDown aria-hidden size={20} className="mt-0.5 shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-3 px-4 pb-2 text-[15px] leading-relaxed text-ink">
            {card.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {card.tryThis && (
              <p className={`rounded-[18px] p-3 ${TONE.steppe.fill}`}>
                <span className="font-semibold">Попробуй: </span>
                {card.tryThis}
              </p>
            )}
            <p className="text-sm text-muted">Надёжность данных: {card.evidence}</p>
            {card.sources.length > 1 && (
              <div>
                <p className="text-sm font-semibold text-ink">Ещё источники</p>
                <ul>
                  {card.sources.slice(1).map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-muted underline">
                        {s.name}
                        <span className="sr-only"> (откроется в новой вкладке)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
          <span className={`inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold ${tone.fill} ${tone.ink}`}>
            <Icon aria-hidden size={13} />
            {card.topic}
          </span>
          {first && (
            <a
              href={first.url}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[13px] font-semibold text-link"
            >
              <span className="rounded-full border border-current px-2.5 py-0.5">
                Источник: {first.name}
              </span>
              <ExternalLink aria-hidden size={14} />
              <span className="sr-only"> (откроется в новой вкладке)</span>
            </a>
          )}
        </div>
      </div>
    </article>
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
    <div className="mx-auto max-w-3xl space-y-8">
      {unknown && (
        <p role="status" className="text-sm text-muted">
          Такой карточки нет. Вот все материалы.
        </p>
      )}
      <div role="group" aria-label="Темы" className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[null, ...TOPICS].map((t) => {
          const on = topic === t;
          const st = t ? TOPIC_STYLE[t] : null;
          const Icon = st?.icon;
          const tone = st ? TONE[st.tone] : null;
          return (
            <button
              key={t ?? "all"}
              type="button"
              aria-pressed={on}
              onClick={() => setTopic(t)}
              className={`${chip} snap-start ${on ? "bg-accent text-white" : tone ? `${tone.fill} ${tone.ink}` : "border border-line bg-surface text-ink"}`}
            >
              {Icon && <Icon aria-hidden size={16} />}
              {t ?? "Все"}
            </button>
          );
        })}
      </div>

      {shown.map((t) => {
        const cards = CARDS.filter((c) => c.topic === t);
        return (
          <section key={t} aria-labelledby={`topic-${t}`}>
            <h2 id={`topic-${t}`} className="pb-3 font-display text-[20px] leading-tight font-bold text-ink">
              {t}
            </h2>
            {cards.length === 0 ? (
              <p className="text-muted">В этой теме пока нет карточек.</p>
            ) : (
              <>
                <div className="space-y-3">
                  {cards.map((c) => (
                    <Card key={c.id} card={c} highlighted={target === c.id} />
                  ))}
                </div>
                {/* The shelf plank under the books. */}
                <div aria-hidden className="mt-3 h-2.5 rounded-full bg-trunk/25" />
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
