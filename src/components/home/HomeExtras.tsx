"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { CrisisCard } from "@/components/CrisisCard";
import { hasCrisisWording } from "@/lib/crisis";

/** «Неделю назад ты записал(а)…»: an old note, hidden until tapped (someone may be looking at the screen). */
export function Memory({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Воспоминание" className="rounded-card-lg bg-surface p-4">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
        <History aria-hidden size={15} className="text-s-mind" /> {label} ты записал(а)
      </p>
      {open ? (
        <>
          <p className="mt-1.5 text-[17px] break-words whitespace-pre-wrap text-ink">«{text}»</p>
          {hasCrisisWording(text) && (
            <div className="mt-3">
              <CrisisCard />
            </div>
          )}
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex min-h-11 items-center text-[15px] font-semibold text-link">
          Показать запись
        </button>
      )}
    </section>
  );
}
