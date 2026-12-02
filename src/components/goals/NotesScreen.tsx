"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Pencil, Trash2 } from "lucide-react";
import type { Note } from "@/lib/db";
import { NOTE_MAX, deleteNote, listNotes, saveNote } from "@/lib/notes";
import { hasCrisisWording } from "@/lib/crisis";
import { CrisisCard } from "@/components/CrisisCard";
import { Button, List, Sheet } from "@/components/ui/kit";

const whenFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** «Заметки»: quick private notes; crisis wording shows the calm help card (never blocks). */
export function NotesScreen() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(() => {
    listNotes()
      .then(setNotes)
      .catch(() => setNotes([]));
  }, []);
  useEffect(load, [load]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    const r = await saveNote(text, editing ?? undefined).catch(() => null);
    if (!r) return setError(true);
    setText("");
    setEditing(null);
    setError(false);
    load();
  }

  if (notes === null) return <div aria-busy="true" className="h-48 animate-pulse rounded-card bg-surface-2" />;
  const q = query.trim().toLowerCase();
  const shown = q ? notes.filter((n) => n.text.toLowerCase().includes(q)) : notes;
  const crisis = hasCrisisWording(text) || notes.slice(0, 5).some((n) => hasCrisisWording(n.text));

  return (
    <div className="space-y-4">
      <form onSubmit={onSave} className="rounded-card bg-surface p-5 e1" aria-label={editing ? "Изменить заметку" : "Новая заметка"}>
        <label htmlFor="note" className="sr-only">
          Текст заметки
        </label>
        <textarea
          id="note"
          value={text}
          maxLength={NOTE_MAX}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Что на уме? Идея, вывод дня, что получилось…"
          className="block w-full resize-y rounded-field bg-surface-2 px-4 py-3 type-body text-ink placeholder:text-muted focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none"
        />
        <div className="mt-3 flex items-center gap-2">
          <span className="flex-1 type-caption text-muted tabular-nums">
            {text.length}/{NOTE_MAX}
          </span>
          {editing !== null && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setText("");
              }}
              className="btn btn-ghost px-3"
            >
              Отмена
            </button>
          )}
          <Button type="submit" size="compact" disabled={!text.trim()} className="px-5">
            {editing !== null ? "Сохранить" : "Добавить"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 type-caption text-danger">
            Не получилось сохранить. Попробуй ещё раз.
          </p>
        )}
      </form>

      {crisis && <CrisisCard />}

      {notes.length > 3 && (
        <div>
          <label htmlFor="note-q" className="sr-only">
            Поиск по заметкам
          </label>
          <input
            id="note-q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск"
            className="h-11 w-full rounded-full bg-surface-2 px-4 type-body text-ink placeholder:text-muted focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none"
          />
        </div>
      )}

      {notes.length === 0 ? (
        <p className="px-1 py-4 text-center type-body text-muted">Здесь появятся твои заметки.</p>
      ) : (
        <List aria-label="Заметки" inset="none">
          {shown.map((n) => (
            <li key={n.id} className="flex items-start gap-1 py-3 pr-2 pl-4">
              <div className="min-w-0 flex-1 pt-1">
                <p className="type-body break-words whitespace-pre-wrap text-ink">{n.text}</p>
                <p className="mt-1 type-caption text-muted">{whenFmt.format(n.updatedAt)}</p>
              </div>
              <button
                type="button"
                aria-label="Изменить заметку"
                onClick={() => {
                  setEditing(n.id!);
                  setText(n.text);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface-3"
              >
                <Pencil aria-hidden size={20} />
              </button>
              <button
                type="button"
                aria-label="Удалить заметку"
                onClick={() => setConfirmId(n.id!)}
                className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface-3"
              >
                <Trash2 aria-hidden size={20} />
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-4 py-4 type-body text-muted">Ничего не найдено</li>}
        </List>
      )}

      <Sheet
        open={confirmId !== null}
        onClose={() => setConfirmId(null)}
        title="Удалить заметку?"
        actions={
          <>
            <Button
              variant="danger"
              full
              onClick={async () => {
                const id = confirmId;
                if (id === null) return;
                await deleteNote(id).catch(() => {});
                if (editing === id) {
                  setEditing(null);
                  setText("");
                }
                setConfirmId(null);
                load();
              }}
            >
              Удалить
            </Button>
            <Button variant="ghost" full onClick={() => setConfirmId(null)}>
              Нет
            </Button>
          </>
        }
      >
        <p>Её нельзя будет вернуть.</p>
      </Sheet>

      <p className="flex items-start gap-2 px-1 type-caption text-muted">
        <Lock aria-hidden size={16} className="mt-0.5 shrink-0" />
        Заметки хранятся только на этом устройстве. Они попадают в «Экспорт данных» (файл не зашифрован) и удаляются кнопкой «Удалить все данные».
      </p>
    </div>
  );
}
