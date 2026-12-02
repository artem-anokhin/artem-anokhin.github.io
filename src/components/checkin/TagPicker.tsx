"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { tap } from "@/lib/haptics";
import { CUSTOM_MAX, MAX_CUSTOM, MAX_TAGS, cleanCustom, type Tag } from "@/lib/tags";

/**
 * Multi-select chips «что было сегодня» + own tags. Chips are toggle buttons (aria-pressed).
 * Shows the first `fold` chips and «Ещё» for the rest, so the screen stays calm.
 */
export function TagPicker({
  legend,
  tags,
  kinds,
  custom,
  recent,
  onChange,
  fold = 10,
  placeholder = "Своё: например, плавание с братом",
}: {
  legend: string;
  tags: readonly Tag[];
  kinds: string[];
  custom: string[];
  recent: string[];
  onChange: (next: { kinds: string[]; custom: string[] }) => void;
  /** @deprecated selected chips use the AnswerChip look; kept for callers. */
  activeClass?: string;
  fold?: number;
  placeholder?: string;
}) {
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const inputId = useId();

  // Selected tags always stay visible, even when folded.
  const shown = all ? tags : tags.filter((t, i) => i < fold || kinds.includes(t.id));
  const hidden = tags.length - shown.length;
  const customChips = [...custom, ...recent.filter((r) => !custom.some((c) => c.toLowerCase() === r.toLowerCase()))];

  const [full, setFull] = useState(false);
  const toggle = (id: string) => {
    const on = kinds.includes(id);
    if (!on && kinds.length >= MAX_TAGS) return setFull(true);
    setFull(false);
    tap();
    onChange({ kinds: kinds.includes(id) ? kinds.filter((k) => k !== id) : [...kinds, id], custom });
  };
  const toggleCustom = (c: string) => {
    tap();
    const on = custom.some((x) => x.toLowerCase() === c.toLowerCase());
    if (!on && custom.length >= MAX_CUSTOM) return;
    onChange({ kinds, custom: on ? custom.filter((x) => x.toLowerCase() !== c.toLowerCase()) : [...custom, c] });
  };
  const add = () => {
    const c = cleanCustom(text);
    setText("");
    setAdding(false);
    if (!c || custom.length >= MAX_CUSTOM) return;
    // An own tag equal to a built-in label just selects the built-in chip.
    const builtIn = tags.find((t) => t.label.toLowerCase() === c.toLowerCase());
    if (builtIn) {
      if (!kinds.includes(builtIn.id)) onChange({ kinds: [...kinds, builtIn.id], custom });
      return;
    }
    if (!custom.some((x) => x.toLowerCase() === c.toLowerCase())) onChange({ kinds, custom: [...custom, c] });
  };

  // AnswerChip look (§5.4): selected = steppe + leaf-strong outline («я выбрал»).
  const chip = (on: boolean) => `choice answer inline-flex h-11 items-center gap-1.5 rounded-full px-4 type-body ${on ? "font-semibold" : "font-medium"}`;

  return (
    <fieldset>
      <legend className="mb-2 type-label text-ink-2">
        {legend} <span className="font-normal text-muted">· можно несколько</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {shown.map((t) => {
          const on = kinds.includes(t.id);
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => toggle(t.id)} className={chip(on)}>
              <span aria-hidden>{t.emoji}</span>
              {t.label}
            </button>
          );
        })}
        {customChips.map((c) => {
          const on = custom.some((x) => x.toLowerCase() === c.toLowerCase());
          return (
            <button key={`c-${c}`} type="button" aria-pressed={on} onClick={() => toggleCustom(c)} className={chip(on)}>
              <span aria-hidden>✎</span>
              {c}
            </button>
          );
        })}
        {hidden > 0 && (
          <button type="button" onClick={() => setAll(true)} className="inline-flex h-11 items-center rounded-full px-3 text-[15px] font-semibold text-accent-text">
            Ещё {hidden}
          </button>
        )}
        {!adding && custom.length < MAX_CUSTOM && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex h-11 items-center gap-1 rounded-full bg-surface-2 px-4 text-[15px] font-semibold text-accent-text transition-colors active:bg-surface-3">
            <Plus aria-hidden size={16} /> Своё
          </button>
        )}
      </div>
      {full && (
        <p role="status" className="mt-2 type-caption text-muted">
          Не больше {MAX_TAGS} отметок — снимите одну, чтобы выбрать другую.
        </p>
      )}
      {adding && (
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            Своё занятие
          </label>
          <input
            id={inputId}
            autoFocus
            value={text}
            maxLength={CUSTOM_MAX}
            enterKeyHint="done"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
              if (e.key === "Escape") setAdding(false);
            }}
            placeholder={placeholder}
            className="h-[52px] min-w-0 flex-1 rounded-field bg-surface-2 px-4 type-body text-ink placeholder:text-muted focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none"
          />
          <button type="button" onClick={add} disabled={!text.trim()} className="btn btn-secondary btn-compact shrink-0">
            Добавить
          </button>
          <button type="button" aria-label="Отмена" onClick={() => setAdding(false)} className="grid size-11 place-items-center text-muted">
            <X aria-hidden size={18} />
          </button>
        </div>
      )}
    </fieldset>
  );
}
