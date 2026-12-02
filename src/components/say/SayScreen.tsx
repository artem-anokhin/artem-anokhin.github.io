"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronLeft, Mic } from "lucide-react";
import { CrisisCard } from "@/components/CrisisCard";
import { Orb } from "@/components/brand/Orb";
import { buttonClass } from "@/components/ui/kit";
import { hasCrisisWording } from "@/lib/crisis";
import { saveNote } from "@/lib/notes";
import { dayDraft } from "@/lib/ai/client";
import { draftFacts, draftNote, localReply, type SayMessage } from "@/lib/say";
import { useSpeech } from "@/lib/speech";

const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" });

export type DayDraft = { facts: string[]; ai: boolean; source?: string };
/** Builds the evening draft; the AI version plugs in here and falls back to the rules. */
export type DraftBuilder = (texts: string[]) => Promise<DayDraft>;
const ruleDraft: DraftBuilder = async (texts) => ({ facts: draftFacts(texts), ai: false });
/** AI draft when the proxy is configured; the rules otherwise. */
const aiDraft: DraftBuilder = async (texts) => {
  const r = await dayDraft(texts);
  return r ? { facts: r.facts, ai: true, ...(r.card ? { source: r.card.title } : {}) } : ruleDraft(texts);
};

/** «Скажи Фоку» (screen 12): thoughts by text or voice → evening draft «Я понял так… Верно?». Chat lives only in memory. */
export function SayScreen({ buildDraft = aiDraft }: { buildDraft?: DraftBuilder }) {
  const [msgs, setMsgs] = useState<SayMessage[]>([]);
  const [text, setText] = useState("");
  const [crisis, setCrisis] = useState(false);
  const [draft, setDraft] = useState<DayDraft | null>(null);
  const [saved, setSaved] = useState(false);
  const nextId = useRef(1);
  const speech = useSpeech((t) => setText((v) => (v ? `${v} ${t}` : t)));
  const mine = msgs.filter((m) => m.role === "me").map((m) => m.text);
  const mineKey = mine.join("\n");

  // Re-draft after each new message (rules on device; AI only when configured).
  useEffect(() => {
    if (!mineKey) return;
    let alive = true;
    buildDraft(mineKey.split("\n"))
      .catch(() => ruleDraft(mineKey.split("\n")))
      .then((d) => alive && setDraft(d));
    return () => {
      alive = false;
    };
  }, [mineKey, buildDraft]);

  function send() {
    const t = text.trim();
    if (!t) return;
    const now = Date.now();
    const me: SayMessage = { id: nextId.current++, role: "me", text: t, at: now };
    // Crisis words are caught on the device before anything else happens.
    if (hasCrisisWording(t)) {
      setCrisis(true);
      setMsgs((m) => [...m, me]);
    } else {
      setMsgs((m) => [...m, me, { id: nextId.current++, role: "bot", text: localReply(t), at: now }]);
    }
    setText("");
    setSaved(false);
  }

  async function confirm() {
    if (!draft?.facts.length) return;
    setSaved(!!(await saveNote(draftNote(draft.facts)).catch(() => null)));
  }

  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-col gap-3">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Назад" className="grid size-10 place-items-center rounded-full bg-chip text-ink">
          <ChevronLeft aria-hidden size={22} />
        </Link>
        <h1 className="text-[17px] font-extrabold">Скажи Фоку</h1>
        <span className="size-10" />
      </header>

      {msgs.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <Orb size={72} animated />
          <p className="max-w-[280px] type-body text-muted">Напиши или скажи, что на уме. Вечером соберу это в черновик Минутки.</p>
        </div>
      )}

      <ol aria-label="Сообщения" className="flex flex-col gap-3">
        {msgs.map((m) =>
          m.role === "me" ? (
            <li key={m.id} className="max-w-[78%] self-end rounded-[20px_20px_6px_20px] bg-dark px-4 py-3 text-[15px] leading-[1.4] text-white">
              {m.text}
              <span className="mt-1 block text-right text-[10px] text-[#9c94bf]">{timeFmt.format(m.at)}</span>
            </li>
          ) : (
            <li key={m.id} className="glass max-w-[84%] !rounded-[20px_20px_20px_6px] px-4 py-3">
              {m.ai && <p className="eyebrow">Ответ AI</p>}
              <p className="mt-1 text-[15px] text-ink">{m.text}</p>
              {m.source && <p className="mt-1.5 text-[11px] text-muted">Источник: {m.source}</p>}
            </li>
          ),
        )}
      </ol>

      {crisis && <CrisisCard />}

      {draft && draft.facts.length > 0 && (
        <section aria-labelledby="draft-h" className="mt-1.5 rounded-card bg-t1 p-[18px]">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Черновик дня</p>
            {draft.ai && <span className="text-[11px] font-bold text-muted">Ответ AI</span>}
          </div>
          <h2 id="draft-h" className="mt-2 mb-2.5 text-[18px] font-extrabold">
            Я понял так:
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {draft.facts.map((f) => (
              <li key={f} className="rounded-full bg-chip px-3.5 py-2 text-[13px] font-bold">
                {f}
              </li>
            ))}
          </ul>
          {draft.source && <p className="mt-2 text-[11px] text-muted">Источник: база знаний · {draft.source}</p>}
          {saved ? (
            <p role="status" className="mt-3 font-bold text-ink">
              Сохранено в заметки.
            </p>
          ) : (
            <>
              <p className="my-3 font-bold text-ink">Верно?</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={confirm} className={buttonClass("primary", { size: "compact" })}>
                  Да, сохранить
                </button>
                <Link href="/checkin/" className={buttonClass("secondary", { size: "compact" })}>
                  Поправить
                </Link>
              </div>
            </>
          )}
        </section>
      )}

      <div className="flex-1" />
      {speech.error && (
        <p role="status" className="mb-2 text-center text-[12px] font-semibold text-muted">
          {speech.error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="glass sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] flex items-center gap-2.5 !rounded-full py-2 pr-2 pl-[18px] md:bottom-4"
      >
        <label htmlFor="say-input" className="sr-only">
          Напиши или скажи
        </label>
        <input
          id="say-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={1000}
          placeholder={speech.listening ? "Слушаю…" : "Напиши или скажи…"}
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink placeholder:text-muted focus:outline-none"
        />
        {text.trim() || !speech.supported ? (
          <button type="submit" aria-label="Отправить" disabled={!text.trim()} className="grid size-[46px] shrink-0 place-items-center rounded-full bg-ink text-on-ink disabled:opacity-40">
            <ArrowUp aria-hidden size={20} />
          </button>
        ) : (
          <button type="button" aria-label={speech.listening ? "Остановить запись" : "Сказать голосом"} aria-pressed={speech.listening} onClick={speech.toggle} className="orb grid size-[46px] shrink-0 place-items-center">
            <Mic aria-hidden size={20} strokeWidth={2.2} className="text-[#1a1530]" />
          </button>
        )}
      </form>
    </div>
  );
}
