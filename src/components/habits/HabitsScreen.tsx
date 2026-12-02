"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Plus, Trash2 } from "lucide-react";
import { SPHERES, type SphereKey } from "@/lib/checkin";
import type { Habit } from "@/lib/db";
import { HABIT_FORMATION, HABIT_IDEAS } from "@/lib/habitIdeas";
import { HABIT_TITLE_MAX, MAX_HABITS, activeHabits, addHabit, archiveHabit } from "@/lib/habits";
import { SPHERE_STYLE } from "@/lib/spheres";
import { AnswerChip, Button, Card, EmptyState, FeatureCard, List, SectionHeader, TextField } from "@/components/ui/kit";

const IDEAS_FIRST = 5;

const REASON: Record<string, string> = {
  limit: `Уже ${MAX_HABITS} привычек — убери одну, чтобы добавить новую.`,
  duplicate: "Такая привычка уже есть.",
  empty: "Напиши, что хочешь делать.",
  consent: "Сначала дай согласие на хранение данных.",
};

/** /habits/: manage up to 5 habits — sourced ideas or your own. */
export function HabitsScreen() {
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [title, setTitle] = useState("");
  const [sphere, setSphere] = useState<SphereKey>("work");
  const [msg, setMsg] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [ownOpen, setOwnOpen] = useState(false);

  const [rev, setRev] = useState(0);
  const load = () => setRev((n) => n + 1);
  useEffect(() => {
    let alive = true;
    activeHabits()
      .then((h) => alive && setHabits(h))
      .catch(() => alive && setHabits([]));
    return () => {
      alive = false;
    };
  }, [rev]);

  async function add(t: string, s: SphereKey, ideaId?: string) {
    const r = await addHabit(t, s, ideaId);
    setMsg(r.ok ? `Добавлено: ${r.habit.title}` : REASON[r.reason]!);
    if (r.ok && !ideaId) {
      setTitle("");
      setOwnOpen(false);
    }
    load();
  }

  async function remove(h: Habit) {
    await archiveHabit(h.id!);
    setMsg(`Убрано: ${h.title}. Отметки прошлых дней сохранены.`);
    load();
  }

  if (habits === null) return <div aria-busy="true" className="h-64 animate-pulse rounded-card bg-surface-2" />;
  const full = habits.length >= MAX_HABITS;
  const taken = new Set(habits.map((h) => h.ideaId).filter(Boolean));

  return (
    <div className="space-y-8">
      <p role="status" className="type-body font-semibold text-leaf-deep empty:hidden">
        {msg}
      </p>

      <section aria-labelledby="mine-h">
        <SectionHeader id="mine-h" title="Мои привычки" meta={`${habits.length} из ${MAX_HABITS}`} />
        {habits.length === 0 ? (
          <Card className="p-0">
            <EmptyState mood="calm" stage={1} title="Пока пусто" text="Выбери 1–3 идеи ниже — начать с малого проще." />
          </Card>
        ) : (
          <List>
            {habits.map((h) => {
              const st = SPHERE_STYLE[h.sphere];
              const Icon = st.icon;
              return (
                <li key={h.id} className="flex min-h-16 items-center gap-3 py-2 pr-2 pl-4">
                  <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-field ${st.tint} ${st.ink}`}>
                    <Icon size={22} strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1 type-body-strong text-ink">{h.title}</span>
                  <button
                    type="button"
                    onClick={() => remove(h)}
                    aria-label={`Убрать привычку: ${h.title}`}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-danger active:bg-surface-3"
                  >
                    <Trash2 aria-hidden size={20} />
                  </button>
                </li>
              );
            })}
          </List>
        )}
      </section>

      <section aria-labelledby="ideas-h">
        <SectionHeader id="ideas-h" title="Идеи с источниками" />
        <List>
          {(showAll ? HABIT_IDEAS : HABIT_IDEAS.slice(0, IDEAS_FIRST)).map((idea) => {
            const st = SPHERE_STYLE[idea.sphere];
            const Icon = st.icon;
            const has = taken.has(idea.id);
            return (
              <li key={idea.id} className="flex items-start gap-3 py-3 pr-2 pl-4">
                <span aria-hidden className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-field ${st.tint} ${st.ink}`}>
                  <Icon size={22} strokeWidth={2} />
                </span>
                <details className="group min-w-0 flex-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center type-body-strong text-ink [&::-webkit-details-marker]:hidden">
                    {idea.title}
                  </summary>
                  <p className="type-caption text-ink-2">{idea.why}</p>
                  <a href={idea.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 type-label text-accent-text">
                    Источник: {idea.source}
                    <ExternalLink aria-hidden size={16} />
                    <span className="sr-only"> (откроется в новой вкладке)</span>
                  </a>
                </details>
                <button
                  type="button"
                  disabled={has || full}
                  onClick={() => add(idea.title, idea.sphere, idea.id)}
                  aria-label={has ? `Уже добавлено: ${idea.title}` : `Добавить: ${idea.title}`}
                  className={`grid size-11 shrink-0 place-items-center rounded-full transition-colors ${
                    has ? "bg-steppe text-leaf-deep" : "bg-soft text-accent-text active:bg-surface-3 disabled:bg-surface-2 disabled:text-muted"
                  }`}
                >
                  {has ? <Check aria-hidden size={22} strokeWidth={2.5} /> : <Plus aria-hidden size={22} />}
                </button>
              </li>
            );
          })}
        </List>
        {!showAll && (
          <Button variant="ghost" className="mt-1 -ml-3" onClick={() => setShowAll(true)}>
            Показать ещё {HABIT_IDEAS.length - IDEAS_FIRST}
          </Button>
        )}
      </section>

      {!ownOpen ? (
        <Button variant="secondary" full icon={Plus} disabled={full} onClick={() => setOwnOpen(true)}>
          Своя привычка
        </Button>
      ) : (
        <section aria-labelledby="own-h">
          <SectionHeader id="own-h" title="Своя привычка" />
          <Card>
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void add(title, sphere);
              }}
            >
              <TextField
                label="Что делать каждый день"
                value={title}
                maxLength={HABIT_TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Например: 20 минут чтения"
              />
              <fieldset>
                <legend className="mb-2 type-label text-ink-2">Сфера</legend>
                <div className="flex flex-wrap gap-2">
                  {SPHERES.map(({ key, title: t }) => (
                    <AnswerChip key={key} size="sm" selected={key === sphere} onClick={() => setSphere(key)}>
                      {t}
                    </AnswerChip>
                  ))}
                </div>
              </fieldset>
              <Button type="submit" full disabled={full || !title.trim()}>
                Добавить
              </Button>
            </form>
          </Card>
        </section>
      )}

      <FeatureCard tone="soft">
        <p className="type-body text-ink">{HABIT_FORMATION.text}</p>
        <a href={HABIT_FORMATION.url} target="_blank" rel="noopener noreferrer" className="-mb-2 inline-flex min-h-11 items-center gap-1.5 type-label text-accent-text">
          {HABIT_FORMATION.source}
          <ExternalLink aria-hidden size={16} />
          <span className="sr-only"> (откроется в новой вкладке)</span>
        </a>
      </FeatureCard>
    </div>
  );
}
