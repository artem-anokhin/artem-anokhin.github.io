"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { renderPng, shareOrDownload } from "@/lib/shareCard";
import { wrappedCardSvg, type WrappedInput } from "@/lib/wrapped";
import { DawnScene } from "@/components/brand/Oskin";
import { Button } from "@/components/ui/kit";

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
    <section aria-labelledby="persona-h" className="night overflow-hidden rounded-feature text-center">
      <DawnScene night stage={2} mood="happy" prop="arms-up" height={220} />
      <div className="px-6 pt-2 pb-6">
        <p className="type-label text-night-muted">Твой тип недели</p>
        <h2 id="persona-h" className="mt-1 type-title text-[24px] leading-[30px] text-night-ink">
          {persona.title}
        </h2>
        <p className="mt-2 type-body text-night-muted">Потому что {persona.why}</p>
        <Button variant="night" size="compact" icon={Share2} className="mt-5" onClick={onShare} disabled={status === "busy"}>
          Поделиться в сторис
        </Button>
        <p role="status" className="mt-2 type-caption text-night-muted empty:hidden">
          {status === "downloaded" ? "Картинка сохранена." : status === "error" ? "Не получилось создать картинку." : ""}
        </p>
      </div>
    </section>
  );
}
