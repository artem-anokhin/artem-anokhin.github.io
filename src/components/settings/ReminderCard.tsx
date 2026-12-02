"use client";

import { CalendarPlus, Download } from "lucide-react";
import { useState } from "react";
import { TimeField } from "@/components/ui/controls";
import { SectionHeader } from "@/components/ui/kit";
import { buildIcs, googleCalendarUrl, isTime } from "@/lib/reminder";

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || window.location.origin;

/** Daily reminder via the user's own calendar — no server, no notifications permission. */
export function ReminderCard() {
  const [time, setTime] = useState("21:00");
  const [done, setDone] = useState(false);
  const ok = isTime(time);

  function downloadIcs() {
    const blob = new Blob([buildIcs(time, appUrl())], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "focusai-reminder.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setDone(true);
  }

  const row = "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left type-body-strong text-accent-text transition-colors active:bg-surface-3";
  const sq = "grid size-10 shrink-0 place-items-center rounded-field bg-soft text-accent-text";
  return (
    <section id="reminder" aria-labelledby="s-reminder" className="scroll-mt-6">
      <SectionHeader id="s-reminder" title="Напоминание" />
      <ul className="list" data-inset="icon">
        <li className="px-4 py-4">
          <TimeField label="Время Минутки" value={time} onChange={(v) => { setTime(v); setDone(false); }} />
        </li>
        <li>
          <a
            href={ok ? googleCalendarUrl(time, appUrl()) : undefined}
            aria-disabled={!ok}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => ok && setDone(true)}
            className={`${row} ${ok ? "" : "pointer-events-none opacity-50"}`}
          >
            <span aria-hidden className={sq}>
              <CalendarPlus size={22} />
            </span>
            Google Календарь
            <span className="sr-only"> (откроется в новой вкладке)</span>
          </a>
        </li>
        <li>
          <button type="button" disabled={!ok} onClick={downloadIcs} className={`${row} disabled:opacity-50`}>
            <span aria-hidden className={sq}>
              <Download size={22} />
            </span>
            Другой календарь (.ics)
          </button>
        </li>
      </ul>
      <p role="status" className="mt-2 px-1 type-caption text-muted">
        {done
          ? "Готово — проверь, что событие появилось в календаре."
          : "Ежедневное событие в твоём календаре. Google получит только время, название и ссылку. Для iPhone выбери .ics."}
      </p>
    </section>
  );
}
