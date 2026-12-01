"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Download, LifeBuoy } from "lucide-react";
import { treeMessages, type TreeState } from "@/lib/tree";
import { loadTree } from "@/lib/garden";
import { getStart } from "@/lib/start";
import { loadUnlocks, type UnlockState } from "@/lib/unlocks";
import { DawnScene, Oskin, STAGE_NAMES, type OskinStage } from "@/components/brand/Oskin";
import { btnPrimary } from "@/components/ui/controls";
import { plural } from "@/lib/plural";
import { GrowthMap } from "./GrowthMap";
import { ShareWeek } from "./ShareWeek";
import { Awards } from "./Awards";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; tree: TreeState; unlocks: UnlockState; name?: string };

const label = "text-[12px] font-semibold tracking-[.07em] uppercase";

export function TreeScreen() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [reload, setReload] = useState(0);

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

  if (state.kind === "loading") return <div aria-busy role="status" aria-label="Загрузка" className="h-96 animate-pulse rounded-[28px] bg-garden" />;
  if (state.kind === "error") {
    return (
      <section role="alert" className="rounded-[24px] bg-surface p-5">
        <p className="text-ink">Не удалось загрузить данные с устройства.</p>
        <button type="button" className={`${btnPrimary} btn-lip mt-4`} onClick={() => setReload((n) => n + 1)}>
          Повторить
        </button>
      </section>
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
  const next = unlocks.next;

  return (
    <div className="space-y-7">
      <section id="tree-card" aria-labelledby="garden-title" className="-mx-4 -mt-4 overflow-hidden bg-soft md:mx-0 md:mt-0 md:rounded-[28px]">
        <header className="px-5 pt-6">
          <p className={`${label} text-leaf-deep dark:text-leaf`}>{days > 0 ? `Глава 1 · день ${days}` : "Глава 1 · начало"}</p>
          <h1 id="garden-title" className="mt-1 font-display text-[34px] leading-tight font-bold text-ink">
            Сад
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            {tree.drops} {plural(tree.drops, ["лист", "листа", "листьев"])} · ни один не потерян
          </p>
        </header>
        <DawnScene stage={stage} mood={mood} height={230} animated title={title} />
        {/* Clean Өскін for the share card (story image), not shown on screen. */}
        <div id="share-oskin" hidden>
          <Oskin stage={stage} mood={mood} title={title} size={200} grain />
        </div>
      </section>

      {line && (
        <section aria-label="Сообщение" className="rounded-[24px] bg-surface p-4">
          <p className="text-[16px] text-ink">
            <span className="font-semibold">{name ? `«${name}»` : "Өскін"}: </span>
            {line.text}
          </p>
          {line.source && (
            <a href={line.source.url} target="_blank" rel="noopener noreferrer" className="mt-1 flex min-h-11 items-center text-[13px] text-muted underline">
              Источник: {line.source.name}
              <span className="sr-only"> (откроется в новой вкладке)</span>
            </a>
          )}
          {(tree.wilting || days === 0) && (
            <Link href="/checkin/" className={`${btnPrimary} btn-lip mt-3 w-full`}>
              Сделать Минутку
            </Link>
          )}
        </section>
      )}

      <GrowthMap unlocks={unlocks} />

      {next && (
        <section aria-label="Следующая ветка" className="flex items-center gap-3 rounded-[24px] bg-garden p-4">
          <svg viewBox="0 0 24 24" width={28} height={28} aria-hidden className="shrink-0">
            <path d="M12 22 V13" stroke="#2F7D4F" strokeWidth={2.4} strokeLinecap="round" />
            <path d="M12 14 C6 12 6 5 12 2 C18 5 18 12 12 14Z" fill="#A9D88E" />
          </svg>
          <p className="text-[15px] text-ink">
            <span className="block font-semibold">Следующая ветка — {next.branch.name}</span>
            {unlocks.showAll
              ? "Функции уже открыты в настройках, а ветка распустится сама"
              : `Распустится через ${next.daysLeft} ${plural(next.daysLeft, ["день", "дня", "дней"])} с Минуткой`}
          </p>
        </section>
      )}

      <section aria-labelledby="always-title" className="rounded-[24px] bg-surface p-4">
        <h2 id="always-title" className={`${label} text-muted`}>
          Всегда доступно
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["/settings/#s-about", "Помощь 111 · 150", LifeBuoy],
              ["/library/", "Полка знаний", BookOpen],
              ["/settings/#s-export", "Экспорт и удаление", Download],
            ] as const
          ).map(([href, text, Icon]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-soft px-3.5 text-[14px] font-semibold text-link">
                <Icon aria-hidden size={16} />
                {text}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="week-title">
        <h2 id="week-title" className="px-1 pb-3 font-display text-[20px] font-bold text-ink">
          Эта неделя
        </h2>
        <dl className="grid grid-cols-4 divide-x divide-line rounded-[24px] bg-surface py-4 text-center">
          {[
            ["Минутки", String(tree.week.checkins)],
            ["Тесты", String(tree.week.tests)],
            ["Заходы", String(tree.week.sessions)],
            ["Лучший", tree.week.best ? String(tree.week.best.score) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="px-1">
              <dd className="font-display text-[24px] font-black text-ink tabular-nums">{v}</dd>
              <dt className="mt-1 text-[13px] text-muted">{k}</dt>
            </div>
          ))}
        </dl>
        <ShareWeek stageName={stageName.toLowerCase()} activeDays={tree.week.checkins} />
      </section>

      <div className="rounded-[28px] bg-garden px-2 py-4 empty:hidden">
        <Awards stage={tree.stage} />
      </div>

      <section aria-label="Настоящие деревья" className="flex items-center gap-3 rounded-[24px] bg-apricot-soft p-4 text-night">
        <svg viewBox="0 0 24 24" width={32} height={32} aria-hidden className="shrink-0">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={12} cy={7} rx={3.2} ry={4.6} fill="#EE8A4D" transform={`rotate(${a} 12 12)`} />
          ))}
          <circle cx={12} cy={12} r={2.6} fill="#FCE3D0" />
        </svg>
        <p className="text-[15px]">
          Когда Өскін зацветёт, партнёры посадят настоящее дерево. <span className="text-[#566079]">(партнёров ищем)</span>
        </p>
      </section>

      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-1 text-[15px] font-semibold text-link">
          Откуда листья
          <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
        </summary>
        <ul className="mt-1 divide-y divide-line overflow-hidden rounded-[24px] bg-surface">
          {[
            ["Минутка", "bg-navy"],
            ["Мини-тест", "bg-accent"],
            ["Тихий заход до конца", "bg-s-sleep"],
            ["Хотя бы одна привычка", "bg-s-activity"],
            ["День «Эксперимента недели»", "bg-leaf"],
          ].map(([k, c]) => (
            <li key={k} className="flex min-h-14 items-center gap-3 px-4">
              <span aria-hidden className={`size-2.5 -rotate-45 rounded-[50%_50%_50%_2px] ${c}`} />
              <span className="flex-1 font-medium text-ink">{k}</span>
              <span className="text-[14px] font-semibold text-muted">+1 в день</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-[13px] text-muted">Листья не пропадают. Пропуск ничего не отнимает.</p>
      </details>
    </div>
  );
}
