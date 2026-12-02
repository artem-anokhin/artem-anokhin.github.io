"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Download, LifeBuoy } from "lucide-react";
import { treeMessages, type TreeState } from "@/lib/tree";
import { loadTree } from "@/lib/garden";
import { getStart } from "@/lib/start";
import { loadUnlocks, type UnlockState } from "@/lib/unlocks";
import { DawnScene, Oskin, STAGE_NAMES, type OskinStage } from "@/components/brand/Oskin";
import { Button, Card, FeatureCard, LEAF_PATH, List, Row, SectionHeader, Sheet, Stat, buttonClass } from "@/components/ui/kit";
import { plural } from "@/lib/plural";
import { GrowthMap } from "./GrowthMap";
import { ShareWeek } from "./ShareWeek";
import { Awards } from "./Awards";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; tree: TreeState; unlocks: UnlockState; name?: string };

const SOURCES = ["Минутка", "Мини-тест", "Тихий заход до конца", "Хотя бы одна привычка", "День «Эксперимента недели»"];

/** Small apricot flower (only flowers and sun are apricot). */
function Flower() {
  return (
    <svg viewBox="0 0 24 24" width={48} height={48} aria-hidden className="shrink-0">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={12} cy={6.8} rx={3.3} ry={4.8} fill="var(--color-apricot)" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx={12} cy={12} r={2.8} fill="var(--color-apricot-soft)" />
    </svg>
  );
}

export function TreeScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);
  const [leaves, setLeaves] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([loadTree(), loadUnlocks(), getStart().catch(() => null)])
      .then(([tree, unlocks, start]) => {
        if (alive) setState({ kind: "ready", tree, unlocks, name: start?.treeName });
      })
      .catch(() => alive && setState({ kind: "error" }));
    return () => {
      alive = false;
    };
  }, [reload]);

  // A tab left open overnight must count the new day.
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && setReload((n) => n + 1);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  if (state.kind === "loading") return <div aria-busy role="status" aria-label="Загрузка" className="h-96 animate-pulse rounded-feature bg-surface-2" />;
  if (state.kind === "error") {
    return (
      <Card as="section" className="space-y-4">
        <p role="alert" className="type-body text-ink">
          Не удалось загрузить данные с устройства.
        </p>
        <Button full onClick={() => setReload((n) => n + 1)}>
          Повторить
        </Button>
      </Card>
    );
  }

  const { tree, unlocks, name } = state;
  // Growth on this screen follows days with a Минутка (the same count that opens branches).
  const stage = unlocks.branch as OskinStage;
  const stageName = STAGE_NAMES[stage];
  const mood = tree.wilting ? "sleepy" : stage >= 4 ? "happy" : "calm";
  const days = unlocks.daysWithData;
  // Week facts are shown as numbers below; keep only the friendly line.
  const line = treeMessages(tree).find((m) => !/^(За 7 дней|Лучший Focus Score недели)/.test(m.text));
  const title = `Өскін${name ? ` «${name}»` : ""}: ${stageName.toLowerCase()}${tree.wilting ? ", отдыхает" : ""}`;

  return (
    <div>
      <header>
        <p className="type-label-caps text-muted">{days > 0 ? `Глава 1 · день ${days}` : "Глава 1 · начало"}</p>
        <h1 id="garden-title" className="mt-1 type-display text-ink">
          Сад
        </h1>
        <p className="mt-1 type-caption text-muted">
          {tree.drops} {plural(tree.drops, ["лист", "листа", "листьев"])} · ни один не потерян
        </p>
      </header>

      <section id="tree-card" aria-labelledby="garden-title" className="-mx-5 mt-4">
        <DawnScene stage={stage} mood={mood} height={260} heroScale={stage === 0 ? 1.6 : 1.15} title={title} className="block" />
        {/* Clean Өскін for the share card (story image), not shown on screen. */}
        <div id="share-oskin" hidden>
          <Oskin stage={stage} mood={mood} title={title} size={200} grain />
        </div>
      </section>

      {line && (
        <section aria-label="Сообщение" className="relative -mt-6 rounded-card bg-surface p-5 e1">
          <p className="type-body text-ink">
            <span className="font-semibold">{name ? `«${name}»` : "Өскін"}: </span>
            {line.text}
          </p>
          {line.source && (
            <a href={line.source.url} target="_blank" rel="noopener noreferrer" className="-mb-2 flex min-h-11 items-center type-caption text-muted underline underline-offset-2">
              Источник: {line.source.name}
              <span className="sr-only"> (откроется в новой вкладке)</span>
            </a>
          )}
          {(tree.wilting || days === 0) && (
            <Link href="/checkin/" className={`${buttonClass("primary", { full: true })} mt-4`}>
              Сделать Минутку
            </Link>
          )}
        </section>
      )}

      <div className="mt-8">
        <GrowthMap unlocks={unlocks} />
      </div>

      <section aria-labelledby="week-title" className="mt-8">
        <SectionHeader id="week-title" title="Эта неделя" action={{ label: "Откуда листья", onClick: () => setLeaves(true) }} />
        <div className="grid grid-cols-2 gap-3">
          <Stat tile size="s" value={tree.week.checkins} caption="Минутки" />
          <Stat tile size="s" value={tree.week.tests} caption="Тесты" />
          <Stat tile size="s" value={tree.week.sessions} caption="Заходы" />
          <Stat tile size="s" value={tree.week.best ? tree.week.best.score : "—"} caption="Лучший" />
        </div>
        <ShareWeek stageName={stageName.toLowerCase()} activeDays={tree.week.checkins} />
      </section>

      <div className="mt-8 empty:hidden">
        <Awards stage={tree.stage} />
      </div>

      <section aria-label="Настоящие деревья" className="mt-8">
      <FeatureCard as="div" tone="apricot">
        <div className="flex items-center gap-4">
          <Flower />
          <p className="type-body">
            Когда Өскін зацветёт, партнёры посадят настоящее дерево. <span className="text-apricot-ink">(партнёров ищем)</span>
          </p>
        </div>
      </FeatureCard>
      </section>

      <section aria-labelledby="always-title" className="mt-8">
        <SectionHeader id="always-title" title="Всегда доступно" />
        <List>
          <Row href="/settings/#s-about" icon={LifeBuoy} iconClass="bg-apricot-soft text-apricot-ink" title="Помощь 111 · 150" subtitle="Если тяжело" chevron />
          <Row href="/library/" icon={BookOpen} iconClass="bg-soft text-accent-text" title="Полка знаний" subtitle="Карточки с источниками" chevron />
          <Row href="/settings/#s-export" icon={Download} iconClass="bg-steppe text-leaf-deep" title="Экспорт и удаление" subtitle="Данные на устройстве" chevron />
        </List>
      </section>

      <Sheet open={leaves} onClose={() => setLeaves(false)} title="Откуда листья">
        <ul className="divide-y divide-line">
          {SOURCES.map((k) => (
            <li key={k} className="flex min-h-14 items-center gap-3">
              <svg viewBox="7 1 10 14" width={12} height={16} aria-hidden>
                <path d={LEAF_PATH} fill="var(--color-leaf-strong)" />
              </svg>
              <span className="flex-1 type-body-strong text-ink">{k}</span>
              <span className="type-caption font-medium text-muted">+1 в день</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 type-caption text-muted">Листья не пропадают. Пропуск ничего не отнимает.</p>
      </Sheet>
    </div>
  );
}
