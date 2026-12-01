"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { renderPng, shareOrDownload } from "@/lib/shareCard";
import { wrappedCardSvg, type WrappedInput } from "@/lib/wrapped";
import { DawnScene } from "@/components/brand/Oskin";
import { btnNight } from "@/components/ui/controls";

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || window.location.host;

/** «Тип недели» + story card, built on the device; the user decides whether to share. */
export function ShareWrapped(props: Omit<WrappedInput, "url">) {
  const [status, setStatus] = useState<"idle" | "busy" | "downloaded" | "error">("idle");
  const { persona } = props;

  async function onShare() {
    setStatus("busy");
    try {
      const r = await shareOrDownload(await renderPng(wrappedCardSvg({ ...props, url: appUrl() })), "focusai-week.png", "Моя неделя в FocusAI");
      setStatus(r === "downloaded" ? "downloaded" : "idle");
    } catch (e) {
      setStatus(e instanceof DOMException && e.name === "AbortError" ? "idle" : "error");
    }
  }

  return (
    <section aria-labelledby="persona-h" className="night overflow-hidden rounded-[28px] text-center">
      <DawnScene night stage={2} mood="happy" prop="arms-up" height={200} />
      <div className="px-5 pt-1 pb-5">
        <p className="text-[12px] font-semibold tracking-[.07em] text-night-muted uppercase">Твой тип недели</p>
        <h2 id="persona-h" className="mt-2 font-display text-[26px] leading-tight font-bold text-night-ink">
          <span aria-hidden>{persona.emoji} </span>
          {persona.title}
        </h2>
        <p className="mt-1 text-[15px] text-night-muted">Потому что {persona.why}</p>
        <button
          type="button"
          onClick={onShare}
          disabled={status === "busy"}
          className={`${btnNight} mt-4`}
        >
          <Share2 aria-hidden size={18} /> Поделиться в сторис
        </button>
        <p role="status" className="mt-2 text-[13px] text-night-muted empty:hidden">
          {status === "downloaded" ? "Картинка сохранена." : status === "error" ? "Не получилось создать картинку." : ""}
        </p>
      </div>
    </section>
  );
}
