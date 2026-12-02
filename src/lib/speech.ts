"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
};

/** Errors after which dictation will not work here (blocked mic, no recognition service — e.g. Brave). */
const FATAL = new Set(["not-allowed", "service-not-allowed", "network", "audio-capture", "language-not-supported"]);
export const SPEECH_UNAVAILABLE = "Голос здесь не работает — попробуй Chrome или Safari, или напиши текстом.";

function ctor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  // Brave exposes the API but ships without the recognition service: it fails silently.
  if ("brave" in navigator) return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Web Speech dictation (ru-RU). `supported` is false where the browser has none: hide the mic then; `error` says why it stopped working. */
export function useSpeech(onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  }, [onText]);

  useEffect(() => {
    // Detected after mount: the static HTML must match on server and client.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(!!ctor());
    return () => rec.current?.stop();
  }, []);

  const toggle = useCallback(() => {
    const C = ctor();
    if (!C) return;
    if (rec.current) {
      rec.current.stop();
      return;
    }
    const r = new C();
    r.lang = "ru-RU";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const text = Array.from(e.results)
        .map((x) => x[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (text) cb.current(text);
    };
    const stop = () => {
      rec.current = null;
      setListening(false);
    };
    const fail = () => {
      stop();
      setSupported(false);
      setError(SPEECH_UNAVAILABLE);
    };
    r.onend = stop;
    r.onerror = (e) => (FATAL.has(e?.error ?? "") ? fail() : stop());
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      fail();
    }
  }, []);

  return { supported, listening, toggle, error };
}
