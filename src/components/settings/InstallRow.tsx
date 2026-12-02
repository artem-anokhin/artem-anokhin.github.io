"use client";

import { Share, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** «Установить на экран Домой»: native prompt on Android/Chrome, short how-to on iPhone. Hidden when installed. A row for a settings list. */
export function InstallRow() {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [showHow, setShowHow] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // Deferred: the static HTML renders without this row; the client decides after hydration.
    queueMicrotask(() => {
      setInstalled(!!standalone);
      setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    });
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as PromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!prompt && !ios)) return null;

  async function onClick() {
    if (prompt) {
      await prompt.prompt().catch(() => {});
      setPrompt(null);
    } else setShowHow((v) => !v);
  }

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-expanded={prompt ? undefined : showHow}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-3"
      >
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-field bg-surface-2 text-ink-2">
          <Smartphone size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block type-body-strong text-ink">Установить на экран «Домой»</span>
          <span className="block type-caption text-muted">Работает без интернета</span>
        </span>
      </button>
      {showHow && (
        <p className="flex items-start gap-2 px-4 pb-4 pl-[68px] type-caption text-ink-2">
          <Share aria-hidden size={18} className="mt-0.5 shrink-0 text-accent-text" />
          <span>В Safari нажми «Поделиться», затем «На экран «Домой»». FocusAI откроется как приложение, без адресной строки.</span>
        </p>
      )}
    </li>
  );
}
