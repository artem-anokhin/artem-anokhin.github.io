"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/db";
import { AWARDS_SEEN_KEY, type Award } from "@/lib/awards";
import { loadAwards } from "@/lib/awardsData";
import { tap } from "@/lib/haptics";
import { getProfile } from "@/lib/settings";
import { SectionHeader, Sheet } from "@/components/ui/kit";
import { AwardArt } from "./AwardArt";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/** Medal: earned = illustration; not yet = dashed circle (progress «4/5» or a faded drawing); secret = «?». */
function Medal({ a, fresh, size = 72 }: { a: Award; fresh: boolean; size?: number }) {
  if (a.done || a.secret) {
    return (
      <span className={cx("grid shrink-0 place-items-center rounded-full", fresh && "animate-pop ring-[3px] ring-leaf-strong ring-offset-2 ring-offset-bg")}>
        <AwardArt id={a.id} done={a.done} secret={a.secret} size={size} />
      </span>
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-line-strong type-caption font-semibold text-muted tabular-nums"
      style={{ width: size, height: size }}
    >
      {a.need > 1 ? `${a.have}/${a.need}` : <AwardArt id={a.id} done={false} size={size - 20} />}
    </span>
  );
}

const status = (a: Award, masked: boolean) => (a.done ? ". Получена." : masked ? ". Пока скрыта." : `. Пока ${a.have} из ${a.need}.`);

/** «Награды»: illustrated milestones (no streaks, never lost) + secret ones shown as «?» until earned. A strip; the full list is a sheet. */
export function Awards({ stage }: { stage: number }) {
  const [list, setList] = useState<Award[] | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [l, seenRow] = await Promise.all([loadAwards(db, stage), db.settings.get(AWARDS_SEEN_KEY)]);
      const seen = new Set(Array.isArray(seenRow?.value) ? (seenRow.value as unknown[]).filter((x): x is string => typeof x === "string") : []);
      const earned = l.filter((a) => a.done).map((a) => a.id);
      // First visit with many earned awards (existing users): mark them seen quietly.
      const quiet = !seenRow && earned.length > 3;
      const newOnes = new Set<string>(quiet ? [] : earned.filter((id) => !seen.has(id)));
      if (!alive) return;
      setList(l);
      setFresh(newOnes);
      if ((newOnes.size > 0 || quiet) && (await getProfile())) {
        if (newOnes.size > 0) tap("success");
        await db.settings.put({ key: AWARDS_SEEN_KEY, value: earned });
      }
    })().catch(() => alive && setList(null));
    return () => {
      alive = false;
    };
  }, [stage]);

  if (!list) return null;
  const got = list.filter((a) => a.done).length;
  // New first, then earned, then the closest locked ones; secrets last.
  const score = (a: Award) => (fresh.has(a.id) ? 3 : a.done ? 2 : a.secret ? 0 : 1 + a.have / a.need / 2);
  const ordered = [...list].sort((a, b) => score(b) - score(a));
  const strip = ordered.slice(0, 6);

  return (
    <section aria-labelledby="awards-title">
      <SectionHeader id="awards-title" title="Награды" meta={`${got} из ${list.length}`} action={{ label: "Все", onClick: () => setAll(true) }} />
      <ul tabIndex={0} aria-label="Награды" className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pt-1 pb-2 [scroll-padding-inline:20px] [scrollbar-width:none]">
        {strip.map((a) => {
          const masked = !!a.secret && !a.done;
          const isNew = fresh.has(a.id);
          return (
            <li key={a.id} className="flex w-[84px] shrink-0 snap-start flex-col items-center gap-2 text-center">
              <Medal a={a} fresh={isNew} />
              <span className={cx("line-clamp-2 type-label", a.done ? "text-ink" : "font-medium text-muted")}>
                {isNew && <span className="block text-leaf-deep">Новая</span>}
                {masked ? "Секрет" : a.title}
                <span className="sr-only">{status(a, masked)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <Sheet open={all} onClose={() => setAll(false)} title={`Награды · ${got} из ${list.length}`}>
        <p className="type-caption text-muted">Награды не сгорают. Секретные откроются сами: попробуй разное время и длину сессий.</p>
        <ul className="mt-2 divide-y divide-line">
          {ordered.map((a) => {
            const masked = !!a.secret && !a.done;
            return (
              <li key={a.id} className="flex min-h-16 items-center gap-3 py-2.5">
                <Medal a={a} fresh={false} size={48} />
                <span className="min-w-0 flex-1">
                  <span className={cx("block type-body-strong", a.done ? "text-ink" : "text-ink-2")}>
                    {masked ? "Секретная награда" : a.title}
                    <span className="sr-only">{status(a, masked)}</span>
                  </span>
                  <span className="block type-caption text-muted">{masked ? "Откроется сама" : a.hint}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </section>
  );
}
