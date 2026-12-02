"use client";

import { useState } from "react";
import { History } from "lucide-react";
import { CrisisCard } from "@/components/CrisisCard";
import { hasCrisisWording } from "@/lib/crisis";

/** «Неделю назад ты записал(а)…»: an old note, hidden until tapped (someone may be looking at the screen). */
export function Memory({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Воспоминание" className="mt-8 rounded-card bg-surface p-5 e1">
      <p className="flex items-center gap-1.5 type-caption font-medium text-muted">
        <History aria-hidden size={16} className="text-s-mind-ink" /> {label} ты записал(а)
      </p>
      {open ? (
        <>
          <p className="mt-2 type-body break-words whitespace-pre-wrap text-ink">«{text}»</p>
          {hasCrisisWording(text) && (
            <div className="mt-3">
              <CrisisCard />
            </div>
          )}
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost -ml-3 mt-1">
          Показать запись
        </button>
      )}
    </section>
  );
}
