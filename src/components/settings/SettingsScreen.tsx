"use client";

import { BookOpen, Download, Info, LifeBuoy, Presentation, ShieldCheck, Sprout, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, List, Row, SectionHeader, Segmented, Sheet, TextField } from "@/components/ui/kit";
import { HELP_LINES } from "@/lib/crisis";
import { ReminderCard } from "./ReminderCard";
import { FocusGoalCard } from "./FocusGoalCard";
import { InstallRow } from "./InstallRow";
import { ThemeSwitch } from "./ThemeSwitch";
import { GardenToggle } from "./GardenToggle";
import { db } from "@/lib/db";
import { DEMO_DAYS, clearDemo, isDemo, loadDemo } from "@/lib/demo";
import { deleteAllData, downloadJson, exportData, exportFileName, importData } from "@/lib/privacy";
import { MODE_LABEL, getProfile, updateMode, type Mode, type Profile } from "@/lib/settings";
import { TREE_NAME_MAX, cleanTreeName, getStart, saveStart, type StartInfo } from "@/lib/start";

const IMPORT_MAX_BYTES = 5 * 1024 * 1024;

const MODES = (Object.keys(MODE_LABEL) as Mode[]).map((value) => ({ value, label: MODE_LABEL[value] }));

const consentDate = (t: number) => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

const rowCls = "flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-3";
const sq = (tint: string) => `grid size-10 shrink-0 place-items-center rounded-field ${tint}`;

export function SettingsScreen() {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [start, setStart] = useState<StartInfo | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Parsed import file waiting for confirmation. */
  const [pending, setPending] = useState<unknown>(null);
  /** "empty" = no data yet (demo can be loaded), "demo" = demo loaded, "real" = user data. */
  const [dataKind, setDataKind] = useState<"empty" | "demo" | "real" | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);

  useEffect(() => {
    let alive = true;
    getProfile()
      .then((p) => alive && setProfile(p))
      .catch(() => alive && setProfile(null));
    getStart()
      .then((s) => alive && setStart(s))
      .catch(() => {});
    Promise.all([isDemo(), db.checkins.count(), db.focusTests.count()])
      .then(([demo, c, t]) => alive && setDataKind(demo ? "demo" : c + t ? "real" : "empty"))
      .catch(() => alive && setDataKind(null));
    return () => {
      alive = false;
    };
  }, []);

  // Deep links like /settings/#reminder: scroll once the content is rendered.
  const loaded = profile != null;
  useEffect(() => {
    if (!loaded || !window.location.hash) return;
    try {
      document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
    } catch {
      // Malformed hash: nothing to scroll to.
    }
  }, [loaded]);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
    else if (wasConfirming.current) deleteRef.current?.focus(); // back to the trigger after «Отмена»
    wasConfirming.current = confirming;
  }, [confirming]);

  if (profile === undefined) {
    return <div aria-busy="true" className="h-40 animate-pulse rounded-card bg-surface-2" />;
  }
  // No profile: AppShell sends the user to onboarding.
  if (profile === null) return null;

  async function changeMode(mode: Mode) {
    setError(null);
    setSaved(false);
    try {
      const p = await updateMode(mode);
      if (p) {
        setProfile(p);
        setSaved(true);
      }
    } catch {
      setError("Не получилось сохранить. Попробуй ещё раз.");
    }
  }

  async function onSaveName() {
    if (!start || naming === null) return;
    const treeName = cleanTreeName(naming);
    const { treeName: _old, ...rest } = start;
    void _old;
    try {
      const next = await saveStart(treeName ? { ...rest, treeName } : rest);
      if (next) setStart(next);
      setNaming(null);
    } catch {
      setError("Не получилось сохранить. Попробуй ещё раз.");
      setNaming(null);
    }
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > IMPORT_MAX_BYTES) throw new Error("too big");
      const data: unknown = JSON.parse(await file.text());
      if ((data as { format?: unknown })?.format !== "focusai-export") throw new Error("format");
      setPending(data);
    } catch {
      setError("Это не файл экспорта FocusAI.");
    }
  }

  async function onImport() {
    setBusy(true);
    try {
      if (!(await importData(pending))) throw new Error("rejected");
      // Full reload on purpose: every screen re-reads the imported data.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      setBusy(false);
      setPending(null);
      setError("Не получилось импортировать файл. Данные не изменены.");
    }
  }

  async function onExport() {
    setError(null);
    try {
      downloadJson(await exportData(), exportFileName());
    } catch {
      setError("Не получилось экспортировать. Попробуй ещё раз.");
    }
  }

  async function onDemo() {
    setError(null);
    setBusy(true);
    try {
      if (dataKind === "demo") await clearDemo();
      else if (!(await loadDemo())) throw new Error("not empty");
      // Full reload on purpose: every screen re-reads the new data.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      setBusy(false);
      setError("Не получилось. Попробуй ещё раз.");
    }
  }

  async function onDelete() {
    setError(null);
    setBusy(true);
    try {
      await deleteAllData();
      // Full reload on purpose: drops all in-memory state after data is gone.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/welcome/");
    } catch {
      setBusy(false);
      setError("Не получилось удалить данные. Попробуй ещё раз.");
    }
  }

  return (
    <div className="space-y-8">
      {error && (
        <p role="alert" className="type-body font-semibold text-danger">
          {error}
        </p>
      )}

      <ThemeSwitch />

      <section aria-labelledby="s-profile">
        <SectionHeader id="s-profile" title="Профиль" meta={saved ? <span role="status">Сохранено</span> : <span role="status" />} />
        <List>
          <li className="flex min-h-16 items-center gap-3 px-4 py-3">
            <span className="flex-1 type-body-strong text-ink">Сейчас я</span>
            <Segmented label="Сейчас я" options={MODES} value={profile.mode} onChange={changeMode} className="w-[188px]" />
          </li>
          {start && (
            <Row
              icon={Sprout}
              iconClass="bg-steppe text-leaf-deep"
              title="Имя ростка"
              value={start.treeName ?? "Өскін"}
              chevron
              onClick={() => setNaming(start.treeName ?? "")}
            />
          )}
        </List>
      </section>

      <GardenToggle />

      <FocusGoalCard />

      <ReminderCard />

      <section id="s-export" aria-labelledby="s-data" className="scroll-mt-6">
        <SectionHeader id="s-data" title="Данные" />
        <List>
          <li>
            <button type="button" onClick={onExport} className={rowCls}>
              <span aria-hidden className={sq("bg-soft text-accent-text")}>
                <Download size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block type-body-strong text-ink">Экспорт данных (JSON)</span>
                <span className="block type-caption text-muted">Файл не зашифрован, храни бережно</span>
              </span>
            </button>
          </li>
          <li>
            <label className={`${rowCls} cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-focus-ring`}>
              <span aria-hidden className={sq("bg-surface-2 text-ink-2")}>
                <Upload size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block type-body-strong text-ink">Импорт данных</span>
                <span className="block type-caption text-muted">С другого телефона, без аккаунта</span>
              </span>
              <input type="file" accept="application/json,.json" onChange={onPickFile} className="sr-only" />
            </label>
          </li>
          {(dataKind === "empty" || dataKind === "demo") && (
            <li>
              <button type="button" disabled={busy} onClick={onDemo} className={`${rowCls} disabled:opacity-50`}>
                <span aria-hidden className={sq("bg-surface-2 text-ink-2")}>
                  <Presentation size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block type-body-strong text-ink">{dataKind === "demo" ? "Убрать демо-данные" : "Показать демо-данные"}</span>
                  <span className="block type-caption text-muted">
                    {dataKind === "demo" ? "Твои собственные отметки останутся" : `Пример за ${DEMO_DAYS} день с пометкой «демо-данные»`}
                  </span>
                </span>
              </button>
            </li>
          )}
          <InstallRow />
          <Row icon={ShieldCheck} iconClass="bg-steppe text-leaf-deep" title="Согласие дано" subtitle={`${consentDate(profile.consentAt)} · данные только здесь`} />
        </List>
        <Button ref={deleteRef} id="s-delete" variant="danger" full className="mt-4" onClick={() => setConfirming(true)}>
          Удалить все данные
        </Button>
      </section>

      <section id="s-about" aria-labelledby="s-help" className="scroll-mt-6">
        <SectionHeader id="s-help" title="Помощь" />
        <List>
          {HELP_LINES.map((l) => (
            <li key={l.phone}>
              <a href={`tel:${l.phone}`} className={rowCls}>
                <span aria-hidden className={sq("bg-apricot-soft text-apricot-ink")}>
                  <LifeBuoy size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block type-body-strong text-ink">{l.phone}</span>
                  <span className="block type-caption text-muted">{l.label}</span>
                </span>
              </a>
            </li>
          ))}
          <Row href="/library/" icon={BookOpen} iconClass="bg-soft text-accent-text" title="Источники" subtitle="Ссылки у каждой карточки" chevron />
          <Row href="/privacy/" icon={Info} title="О приложении" subtitle="Приватность и данные" chevron />
        </List>
        <p className="mt-2 px-1 type-caption text-muted">Или обратись к психологу своего вуза.</p>
      </section>

      <Sheet
        open={confirming}
        onClose={() => !busy && setConfirming(false)}
        title="Удалить всё без возможности восстановления?"
        actions={
          <>
            <Button variant="danger" full disabled={busy} onClick={onDelete}>
              Да, удалить
            </Button>
            <Button ref={cancelRef} variant="ghost" full disabled={busy} onClick={() => setConfirming(false)}>
              Отмена
            </Button>
          </>
        }
      >
        <p>Удалятся отметки, тесты, привычки, эксперименты и профиль с этого устройства. Сначала можно сделать экспорт.</p>
      </Sheet>

      <Sheet
        open={pending !== null}
        onClose={() => !busy && setPending(null)}
        title="Заменить текущие данные данными из файла?"
        actions={
          <>
            <Button variant="danger" full disabled={busy} onClick={onImport}>
              Да, заменить
            </Button>
            <Button variant="ghost" full disabled={busy} onClick={() => setPending(null)}>
              Отмена
            </Button>
          </>
        }
      >
        <p>Всё, что сейчас на устройстве, заменится содержимым файла.</p>
      </Sheet>

      <Sheet
        open={naming !== null}
        onClose={() => setNaming(null)}
        title="Как назовём росток?"
        actions={
          <>
            <Button full onClick={onSaveName}>
              Сохранить
            </Button>
            <Button variant="ghost" full onClick={() => setNaming(null)}>
              Отмена
            </Button>
          </>
        }
      >
        <TextField
          label="Имя ростка (необязательно)"
          placeholder="Өскін"
          maxLength={TREE_NAME_MAX}
          value={naming ?? ""}
          onChange={(e) => setNaming(e.target.value)}
          className="mt-2"
        />
      </Sheet>
    </div>
  );
}
