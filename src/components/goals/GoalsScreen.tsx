"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, Trash2, Undo2 } from "lucide-react";
import type { Goal } from "@/lib/db";
import { dayKey } from "@/lib/db";
import {
  GOAL_TITLE_MAX,
  GOAL_WHY_MAX,
  MAX_GOALS,
  MAX_STEPS,
  STEP_MAX,
  WOOP_MAX,
  addGoal,
  addStep,
  deleteGoal,
  goalProgress,
  listGoals,
  setGoalDone,
  toggleStep,
} from "@/lib/goals";
import { daysUntil } from "@/lib/exams";
import { hasCrisisWording } from "@/lib/crisis";
import { plural } from "@/lib/plural";
import { tap } from "@/lib/haptics";
import { cardHref } from "@/lib/libraryLinks";
import { CrisisCard } from "@/components/CrisisCard";
import { OskinHead } from "@/components/brand/Oskin";
import { Button, Card, EmptyState, List, SectionHeader, Segmented, Sheet } from "@/components/ui/kit";

const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
const input =
  "h-[52px] w-full rounded-field bg-surface-2 px-4 type-body text-ink placeholder:text-muted focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none";
const fieldLabel = "mb-2 block type-label text-ink-2";
const opt = <span className="font-normal text-muted">· необязательно</span>;

function dueText(due: string): string {
  const d = daysUntil(due);
  const date = dateFmt.format(new Date(`${due}T12:00:00`));
  if (d < 0) return `${date} · срок прошёл`;
  if (d === 0) return `${date} · сегодня`;
  return `до ${date} · ${d} ${plural(d, ["день", "дня", "дней"])}`;
}

/** «Цели»: a few goals with small steps; reaching one is celebrated, nothing is ever «failed». */
export function GoalsScreen() {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [cheer, setCheer] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listGoals()
      .then(setGoals)
      .catch(() => setGoals([]));
  }, []);
  useEffect(load, [load]);

  if (goals === null) return <div aria-busy="true" className="h-48 animate-pulse rounded-card bg-surface-2" />;
  const active = goals.filter((g) => !g.done);
  const reached = goals.filter((g) => g.done);

  async function reach(g: Goal) {
    if (!(await setGoalDone(g.id!, true).catch(() => false))) return setError("Не получилось сохранить. Попробуй ещё раз.");
    tap("success");
    setCheer(g.id!);
    load();
  }

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="type-body font-semibold text-danger">
          {error}
        </p>
      )}
      {cheer !== null && (
        <p role="status" className="flex animate-pop items-center gap-3 rounded-card bg-steppe p-4 type-body-strong text-ink">
          <OskinHead mood="happy" size={44} className="shrink-0" />
          Цель достигнута! Загляни в «Сад» — там новая награда.
        </p>
      )}

      {active.length === 0 && !adding && (
        <Card className="p-0">
          <EmptyState title="Пока нет целей" text="Например: «Сдать матанализ на 4+» и 3 шага к ней." />
        </Card>
      )}

      {active.map((g) => (
        <GoalCard key={g.id} goal={g} onChange={load} onReach={() => reach(g)} onError={setError} />
      ))}

      {adding ? (
        <NewGoal
          onDone={(ok, msg) => {
            if (ok) {
              setAdding(false);
              setError(null);
              load();
            } else setError(msg ?? null);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button variant="secondary" full icon={Plus} disabled={active.length >= MAX_GOALS} onClick={() => setAdding(true)}>
          {active.length >= MAX_GOALS ? `Не больше ${MAX_GOALS} целей сразу` : "Новая цель"}
        </Button>
      )}

      <p className="px-1 type-caption text-muted">
        Помогает записать шаг как план «Если…, то…».{" "}
        <a href={cardHref("if-then")} className="font-semibold text-accent-text underline underline-offset-2">
          Почему это работает
        </a>
      </p>

      {reached.length > 0 && (
        <section aria-labelledby="reached-h" className="pt-4">
          <SectionHeader id="reached-h" title="Достигнуто" meta={String(reached.length)} />
          <List>
            {reached.map((g) => (
              <li key={g.id} className="flex min-h-16 items-center gap-3 py-2 pr-2 pl-4">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-steppe text-leaf-deep">
                  <Check size={22} strokeWidth={2.5} />
                </span>
                <span className="min-w-0 flex-1 truncate type-body-strong text-ink">{g.title}</span>
                <button
                  type="button"
                  aria-label={`Вернуть в активные: ${g.title}`}
                  onClick={async () => {
                    await setGoalDone(g.id!, false).catch(() => {});
                    load();
                  }}
                  className="grid size-11 place-items-center rounded-full text-muted active:bg-surface-3"
                >
                  <Undo2 aria-hidden size={20} />
                </button>
              </li>
            ))}
          </List>
        </section>
      )}
    </div>
  );
}

function GoalCard({ goal, onChange, onReach, onError }: { goal: Goal; onChange: () => void; onReach: () => void; onError: (m: string | null) => void }) {
  const [step, setStep] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const p = goalProgress(goal);
  const allDone = goal.steps.length > 0 && p === 1;

  return (
    <section aria-labelledby={`goal-${goal.id}`} className="rounded-card bg-surface p-5 e1">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 id={`goal-${goal.id}`} className="type-title text-ink">
            {goal.title}
          </h2>
          {goal.why && <p className="mt-1 type-body text-muted">{goal.why}</p>}
          {goal.due && <p className="mt-1 type-caption font-semibold text-ink-2">{dueText(goal.due)}</p>}
          {(goal.obstacle || goal.plan) && (
            <dl className="mt-3 space-y-2 border-t border-line pt-3 type-body">
              {goal.obstacle && (
                <div>
                  <dt className="type-label text-muted">Препятствие</dt>
                  <dd className="text-ink">{goal.obstacle}</dd>
                </div>
              )}
              {goal.plan && (
                <div>
                  <dt className="type-label text-muted">План «если…, то…»</dt>
                  <dd className="font-semibold text-ink">{goal.plan}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
        <button type="button" aria-label={`Удалить цель «${goal.title}»`} onClick={() => setConfirmDel(true)} className="-mt-2 -mr-3 grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface-3">
          <Trash2 aria-hidden size={20} />
        </button>
      </div>

      <Sheet
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        title="Удалить цель и её шаги?"
        actions={
          <>
            <Button
              variant="danger"
              full
              onClick={async () => {
                await deleteGoal(goal.id!).catch(() => {});
                setConfirmDel(false);
                onChange();
              }}
            >
              Удалить
            </Button>
            <Button variant="ghost" full onClick={() => setConfirmDel(false)}>
              Нет
            </Button>
          </>
        }
      >
        <p>«{goal.title}» исчезнет с этого устройства.</p>
      </Sheet>

      {goal.steps.length > 0 && (
        <>
          <div className="mt-4 flex items-center gap-3" aria-hidden>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-leaf-strong transition-[width] duration-500" style={{ width: `${p * 100}%` }} />
            </div>
            <span className="type-caption font-medium text-muted tabular-nums">
              {goal.steps.filter((s) => s.done).length} из {goal.steps.length}
            </span>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {goal.steps.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={s.done}
                  onClick={async () => {
                    await toggleStep(goal.id!, i).catch(() => null);
                    if (!s.done) tap("light");
                    onChange();
                  }}
                  className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
                >
                  <span
                    aria-hidden
                    className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors ${
                      s.done ? "bg-leaf-strong text-white motion-safe:animate-pop" : "shadow-[inset_0_0_0_2px_var(--color-line-strong)]"
                    }`}
                  >
                    {s.done && <Check size={16} strokeWidth={3} />}
                  </span>
                  <span className={`type-body ${s.done ? "text-muted" : "text-ink"}`}>{s.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {goal.steps.length < MAX_STEPS && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await addStep(goal.id!, step).catch(() => null);
            if (r) {
              setStep("");
              onError(null);
              onChange();
            }
          }}
        >
          <label className="sr-only" htmlFor={`step-${goal.id}`}>
            Новый шаг
          </label>
          <input id={`step-${goal.id}`} value={step} maxLength={STEP_MAX} onChange={(e) => setStep(e.target.value)} placeholder="+ шаг" autoComplete="off" className={input} />
          {step.trim() && (
            <Button type="submit" variant="ghost" className="shrink-0 px-3">
              Добавить
            </Button>
          )}
        </form>
      )}
      {hasCrisisWording(`${goal.title} ${goal.why ?? ""} ${goal.obstacle ?? ""} ${goal.plan ?? ""} ${step}`) && (
        <div className="mt-3">
          <CrisisCard />
        </div>
      )}

      <Button variant={allDone ? "primary" : "ghost"} full className="mt-3" onClick={onReach}>
        {allDone ? "Цель достигнута" : "Отметить цель достигнутой"}
      </Button>
    </section>
  );
}

function NewGoal({ onDone, onCancel }: { onDone: (ok: boolean, msg?: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const [due, setDue] = useState("");
  const [steps, setSteps] = useState(["", "", ""]);
  const [method, setMethod] = useState<"steps" | "woop">("steps");
  const [obstacle, setObstacle] = useState("");
  const [plan, setPlan] = useState("");
  const woop = method === "woop";

  return (
    <form
      aria-label="Новая цель"
      className="space-y-5 rounded-card bg-surface p-5 e1"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await addGoal({
          title,
          why,
          due: due || undefined,
          steps: steps.filter((s) => s.trim()),
          ...(woop ? { obstacle, plan: plan.trim() ? `Если ${obstacle.trim() || "…"}, то ${plan.trim()}` : "" } : {}),
        }).catch(() => null);
        if (r?.ok) onDone(true);
        else
          onDone(
            false,
            r?.reason === "full"
              ? `Не больше ${MAX_GOALS} целей сразу.`
              : r?.reason === "consent"
                ? "Нет согласия на хранение данных — открой приложение заново."
                : "Проверь название и дату (не раньше сегодня).",
          );
      }}
    >
      <div>
        <Segmented
          label="Способ"
          options={[
            { value: "steps", label: "Цель и шаги" },
            { value: "woop", label: "Метод WOOP" },
          ]}
          value={method}
          onChange={setMethod}
        />
        {woop && (
          <p className="mt-3 type-caption text-muted">
            Желание → лучший результат → главное препятствие внутри себя → план «Если…, то…».{" "}
            <a href={cardHref("woop")} className="font-semibold text-accent-text underline underline-offset-2">
              Почему работает
            </a>
          </p>
        )}
      </div>
      <div>
        <label htmlFor="g-title" className={fieldLabel}>
          {woop ? "Желание" : "Цель"}
        </label>
        <input id="g-title" required value={title} maxLength={GOAL_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder="Например, сдать сессию без долгов" autoComplete="off" className={input} />
      </div>
      <div>
        <label htmlFor="g-why" className={fieldLabel}>
          {woop ? "Лучший результат — представь его" : "Зачем мне это"} {opt}
        </label>
        <input id="g-why" value={why} maxLength={GOAL_WHY_MAX} onChange={(e) => setWhy(e.target.value)} placeholder={woop ? "Спокойное лето и гордость за себя" : "Чтобы летом спокойно отдохнуть"} autoComplete="off" className={input} />
      </div>
      {woop && (
        <>
          <div>
            <label htmlFor="g-obst" className={fieldLabel}>
              Главное препятствие во мне
            </label>
            <input id="g-obst" value={obstacle} maxLength={WOOP_MAX} onChange={(e) => setObstacle(e.target.value)} placeholder="Вечером залипаю в телефон" autoComplete="off" className={input} />
          </div>
          <div>
            <label htmlFor="g-plan" className={fieldLabel}>
              План: если {obstacle.trim() ? `«${obstacle.trim()}»` : "это случится"}, то я…
            </label>
            <input id="g-plan" value={plan} maxLength={WOOP_MAX} onChange={(e) => setPlan(e.target.value)} placeholder="кладу телефон в другую комнату и ставлю таймер на 25 минут" autoComplete="off" className={input} />
          </div>
        </>
      )}
      <div>
        <label htmlFor="g-due" className={fieldLabel}>
          Срок {opt}
        </label>
        <input id="g-due" type="date" value={due} min={dayKey()} onChange={(e) => setDue(e.target.value)} className={input} />
      </div>
      <fieldset>
        <legend className={fieldLabel}>Первые шаги</legend>
        <div className="space-y-2">
          {steps.map((s, i) => (
            <input
              key={i}
              aria-label={`Шаг ${i + 1}`}
              value={s}
              maxLength={STEP_MAX}
              onChange={(e) => setSteps(steps.map((x, j) => (j === i ? e.target.value : x)))}
              placeholder={["Если пара закончилась, то 25 минут на конспект", "Решить 10 задач из сборника", "Записаться на консультацию"][i]}
              autoComplete="off"
              className={input}
            />
          ))}
        </div>
      </fieldset>
      {hasCrisisWording(`${title} ${why} ${obstacle} ${plan} ${steps.join(" ")}`) && <CrisisCard />}
      <div className="flex flex-col gap-2">
        <Button type="submit" full>
          Сохранить
        </Button>
        <Button variant="ghost" full onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  );
}
