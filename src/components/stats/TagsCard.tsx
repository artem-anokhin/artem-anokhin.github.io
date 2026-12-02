"use client";

import { useState } from "react";
import type { CheckIn } from "@/lib/db";
import { plural } from "@/lib/plural";
import { tagCounts, type TagSphere } from "@/lib/tags";
import { Card, SectionHeader, Segmented } from "@/components/ui/kit";

const TABS: { value: TagSphere; label: string }[] = [
  { value: "rest", label: "Отдых" },
  { value: "activity", label: "Движение" },
  { value: "work", label: "Учёба" },
  { value: "mind", label: "Чувства" },
];
const TOP = 6;

/** «Чем наполнены твои дни»: top check-in tags of the last 30 days, one sphere at a time. */
export function TagsCard({ rows }: { rows: CheckIn[] }) {
  const [tab, setTab] = useState<TagSphere>("rest");
  const counts = tagCounts(rows, tab).slice(0, TOP);
  const max = counts[0]?.count ?? 1;

  return (
    <section aria-labelledby="st-tags">
      <SectionHeader id="st-tags" title="Чем наполнены дни" meta="30 дней" className="mb-0" />
      <p className="-mt-1 mb-3 type-caption text-muted">Отметки «что было сегодня» в Минутке</p>
      <Card>
        <Segmented options={TABS} value={tab} onChange={setTab} label="Сфера" />
        {counts.length === 0 ? (
          <p className="mt-4 type-body text-muted">Пока пусто. Отмечай в Минутке, чем занимался день, — здесь появится твой топ.</p>
        ) : (
          <ul className="mt-4 space-y-3" aria-label={TABS.find((t) => t.value === tab)!.label}>
            {counts.map((c) => (
              <li key={`${c.emoji}${c.label}`} className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate type-caption font-medium text-ink">{c.label}</span>
                    <span className="shrink-0 type-caption text-muted tabular-nums">
                      {c.count} {plural(c.count, ["день", "дня", "дней"])}
                    </span>
                  </span>
                  <span aria-hidden className="mt-1 block h-2 rounded-full bg-surface-2">
                    <span className="block h-2 rounded-full bg-leaf" style={{ width: `${Math.max(6, (c.count / max) * 100)}%` }} />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
