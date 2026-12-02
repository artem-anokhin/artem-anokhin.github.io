"use client";

/**
 * «Степной сад» UI kit (APP-DESIGN.md §5). Tokens and press/selection styles
 * live in globals.css (.btn, .choice, .list, type-*, e1/e2); this file only
 * assembles them into accessible components.
 */

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { tap } from "@/lib/haptics";
import { Oskin, type OskinMood, type OskinStage } from "@/components/brand/Oskin";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ Buttons */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "night" | "light";
export type ButtonSize = "lg" | "compact";

/** Class string for a button look — use on <Link> / <a> that act as buttons. */
export function buttonClass(variant: ButtonVariant = "primary", { size = "lg", full = false }: { size?: ButtonSize; full?: boolean } = {}): string {
  return cx("btn", `btn-${variant}`, size === "compact" && variant !== "ghost" && "btn-compact", full && "w-full");
}

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width (CTA zone). */
  full?: boolean;
  /** Lucide icon shown left of the label (20 px). */
  icon?: LucideIcon;
};

export function Button({ variant = "primary", size = "lg", full, icon: Icon, className, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx(buttonClass(variant, { size, full }), className)} {...rest}>
      {Icon && <Icon aria-hidden strokeWidth={2} />}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------- Cards */

type BoxProps = { children?: ReactNode; className?: string; as?: "div" | "section" | "article" | "aside"; id?: string; "aria-labelledby"?: string };

/** Glass card: white 72 %, white hairline, radius 24, padding 20. `dark` = ink card. */
export function Card({ as: Tag = "div", className, children, dark = false, ...rest }: BoxProps & { dark?: boolean }) {
  return (
    <Tag className={cx(dark ? "card-dark" : "glass", "p-5", className)} {...rest}>
      {children}
    </Tag>
  );
}

export type FeatureTone = "steppe" | "soft" | "apricot" | "t1" | "t2" | "t3" | "t4" | "t5";
const TONE: Record<FeatureTone, string> = {
  steppe: "bg-t2",
  soft: "bg-t1",
  apricot: "bg-t3",
  t1: "bg-t1",
  t2: "bg-t2",
  t3: "bg-t3",
  t4: "bg-t4",
  t5: "bg-t5",
};

/** Tinted feature card (max one per screen). `art` stands on the bottom edge, right. */
export function FeatureCard({ tone = "steppe", art, className, children, as: Tag = "section", ...rest }: BoxProps & { tone?: FeatureTone; art?: ReactNode }) {
  return (
    <Tag className={cx("relative overflow-hidden rounded-feature p-6 text-ink", TONE[tone], className)} {...rest}>
      {art ? (
        <div className="flex gap-3">
          <div className="min-w-0 flex-1">{children}</div>
          <div className="-mb-6 shrink-0 self-end">{art}</div>
        </div>
      ) : (
        children
      )}
    </Tag>
  );
}

/* --------------------------------------------------------------- List / Row */

/** Grouped list: rows separated by hairlines inset under the text (68 px), or 16 px with `inset="none"`. */
export function List({ children, className, inset = "icon", "aria-label": label }: { children: ReactNode; className?: string; inset?: "icon" | "none"; "aria-label"?: string }) {
  return (
    <ul className={cx("list", className)} data-inset={inset} aria-label={label}>
      {children}
    </ul>
  );
}

export type RowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Lucide icon in a 40 px square. */
  icon?: LucideIcon;
  /** Classes for the icon square (sphere tint), e.g. "bg-s-sleep-tint text-s-sleep-ink". */
  iconClass?: string;
  /** Custom leading element instead of `icon`. */
  leading?: ReactNode;
  /** Right side: value text or a control. */
  value?: ReactNode;
  chevron?: boolean;
  href?: string;
  onClick?: () => void;
  /** Done state: muted title (no strike-through). */
  done?: boolean;
  className?: string;
};

/** One list row (min 64 px). Wrap rows in <List>; each Row renders its own <li>. */
export function Row({ title, subtitle, icon: Icon, iconClass = "bg-surface-2 text-ink-2", leading, value, chevron, href, onClick, done, className }: RowProps) {
  const body = (
    <>
      {leading ??
        (Icon && (
          <span aria-hidden className={cx("grid size-10 shrink-0 place-items-center rounded-field", iconClass)}>
            <Icon size={22} strokeWidth={2} />
          </span>
        ))}
      <span className="min-w-0 flex-1">
        <span className={cx("block type-body-strong", done ? "text-muted" : "text-ink")}>{title}</span>
        {subtitle && <span className="mt-0.5 block type-caption text-muted">{subtitle}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 type-caption font-medium text-muted">{value}</span>}
      {chevron && <ChevronRight aria-hidden size={20} className="shrink-0 text-muted" />}
    </>
  );
  const cls = cx("flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left", className);
  const press = "transition-colors duration-[120ms] active:bg-surface-3";
  return (
    <li>
      {href ? (
        <Link href={href} className={cx(cls, press)}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cx(cls, press)}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

/* ---------------------------------------------------------- Chips & choices */

/** Filter chip (36 px, 44 px hit area). Selected = ink pill. */
export function Chip({ selected = false, icon: Icon, className, children, onClick, ...rest }: Omit<ComponentPropsWithRef<"button">, "type"> & { selected?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] leading-[18px] font-bold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
        selected ? "bg-ink text-on-ink" : "bg-chip text-ink",
        className,
      )}
      {...rest}
    >
      {Icon && <Icon aria-hidden size={16} strokeWidth={2} />}
      {children}
    </button>
  );
}

/** Answer chip (onboarding, Минутка tags): green «I chose this» when selected. */
export function AnswerChip({ selected = false, className, children, onClick, size = "lg", ...rest }: Omit<ComponentPropsWithRef<"button">, "type"> & { selected?: boolean; size?: "lg" | "sm" }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(e) => {
        tap();
        onClick?.(e);
      }}
      className={cx("choice answer inline-flex items-center rounded-full type-body font-medium", size === "lg" ? "h-12 px-[18px]" : "h-11 px-4", className)}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Choice tile (duration, rating, goal): 64 px, number + caption. */
export function ChoiceTile({ selected = false, value, caption, className, onClick, ...rest }: Omit<ComponentPropsWithRef<"button">, "type" | "value"> & { selected?: boolean; value: ReactNode; caption?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(e) => {
        tap();
        onClick?.(e);
      }}
      className={cx("choice flex min-h-16 flex-col items-center justify-center rounded-field px-2", className)}
      {...rest}
    >
      <span className="font-display text-[22px] leading-6 font-extrabold tracking-[-0.04em] tabular-nums">{value}</span>
      {caption && " "}
      {caption && <span className="type-caption">{caption}</span>}
    </button>
  );
}

/** Segmented control (2–4 options) for filters/tabs — not an answer. Arrow keys move. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  const move = (e: KeyboardEvent, from: number) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (from + d + options.length) % options.length;
    const next = options[n];
    if (next) onChange(next.value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={cx("relative grid h-10 rounded-full bg-surface-2 p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-full bg-seg-on shadow-[0_2px_0_var(--color-line)] transition-transform duration-200 ease-[var(--ease-out)]"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${i * 100}%)` }}
      />
      {options.map((o, n) => {
        const on = n === i;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[n] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => move(e, n)}
            className={cx(
              "relative z-10 rounded-full px-2 text-[14px] leading-[18px] font-semibold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
              on ? "text-ink" : "text-muted",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------------- Section header */

export function SectionHeader({
  title,
  meta,
  action,
  id,
  className,
}: {
  title: ReactNode;
  /** Caption on the right, e.g. «0 из 2». */
  meta?: ReactNode;
  /** Ghost link/button on the right, e.g. «Все». */
  action?: { label: string; href?: string; onClick?: () => void };
  id?: string;
  className?: string;
}) {
  const act = "btn btn-ghost -mr-3 text-[15px] leading-5";
  return (
    <div className={cx("mb-3 flex min-h-11 items-center justify-between gap-3", className)}>
      <h2 id={id} className="type-title text-ink">
        {title}
      </h2>
      <div className="flex items-center gap-2">
        {meta && <span className="type-caption text-muted">{meta}</span>}
        {action &&
          (action.href ? (
            <Link href={action.href} className={act}>
              {action.label}
            </Link>
          ) : (
            <button type="button" onClick={action.onClick} className={act}>
              {action.label}
            </button>
          ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ Leaf progress */

/** Brand leaf-drop path (brand kit), drawn in viewBox "7 1 10 14". */
export const LEAF_PATH = "M12 14 C6 12 6 5 12 2 C18 5 18 12 12 14Z";

export function LeafProgress({
  total,
  done,
  today,
  size = "m",
  labels,
  label,
  className,
}: {
  total: number;
  /** Number of filled leaves (from the start). */
  done: number;
  /** Index of today's leaf (outlined 2px + 40% fill) if not yet filled. */
  today?: number;
  size?: "m" | "s";
  /** Optional caption under each leaf (e.g. weekday). */
  labels?: readonly string[];
  /** Accessible summary; default «N из M». */
  label?: string;
  className?: string;
}) {
  const [w, h] = size === "m" ? [14, 20] : [10, 14];
  return (
    <div role="img" aria-label={label ?? `${Math.min(done, total)} из ${total}`} className={cx("flex items-start gap-1.5", className)}>
      {Array.from({ length: total }, (_, n) => {
        const filled = n < done;
        const isToday = n === today;
        return (
          <span key={n} className="flex flex-col items-center gap-1">
            <svg viewBox="7 1 10 14" width={w} height={h} aria-hidden className="overflow-visible">
              <path
                d={LEAF_PATH}
                style={{
                  fill: filled || isToday ? "var(--color-leaf-strong)" : "none",
                  fillOpacity: filled ? 1 : 0.4,
                  stroke: filled || isToday ? "var(--color-leaf-strong)" : "var(--color-line-strong)",
                  strokeWidth: isToday && !filled ? 2 : 1.5,
                }}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {labels?.[n] && <span className={cx("type-label", isToday ? "text-ink" : "font-normal text-muted")}>{labels[n]}</span>}
          </span>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------- Sheet */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Bottom sheet: focus trap, Escape / scrim tap / swipe down > 80 px close it. */
export function Sheet({ open, onClose, title, children, actions }: { open: boolean; onClose: () => void; title: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);
  const [drag, setDrag] = useState(0);
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = panel.current;
    (el?.querySelector<HTMLElement>(FOCUSABLE) ?? el)?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== "Tab" || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div aria-hidden className="absolute inset-0 bg-scrim animate-[scrim-in_200ms_linear]" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[88vh] w-full max-w-[480px] flex-col rounded-t-sheet bg-surface-solid px-5 pt-6 pb-[calc(env(safe-area-inset-bottom)+24px)] text-ink shadow-[0_-1px_0_var(--color-line)] animate-[sheet-in_320ms_var(--ease-out)] focus:outline-none"
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest(FOCUSABLE)) return;
          startY.current = e.clientY;
        }}
        onPointerMove={(e) => {
          if (startY.current !== null) setDrag(Math.max(0, e.clientY - startY.current));
        }}
        onPointerUp={() => {
          if (drag > 80) onClose();
          startY.current = null;
          setDrag(0);
        }}
        onPointerCancel={() => {
          startY.current = null;
          setDrag(0);
        }}
      >
        <span aria-hidden className="absolute top-2 left-1/2 h-[5px] w-9 -translate-x-1/2 rounded-[3px] bg-line-strong" />
        <h2 id={titleId} className="type-title">
          {title}
        </h2>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto type-body text-ink-2">{children}</div>
        {actions && <div className="mt-6 flex flex-col gap-2">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* -------------------------------------------------------------- Empty state */

export function EmptyState({
  title,
  text,
  mood = "calm",
  stage = 1,
  action,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  mood?: Extract<OskinMood, "calm" | "sleepy">;
  stage?: OskinStage;
  /** One compact Primary or Ghost. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-5 py-8 text-center">
      <Oskin stage={stage} mood={mood} size={96} />
      <h2 className="mt-4 type-title text-ink">{title}</h2>
      {text && <p className="mt-2 line-clamp-2 type-body text-muted">{text}</p>}
      {children}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ----------------------------------------------------------------- Bud tile */

/** Small bud glyph (24×32): dashed leaf-drop outline over a light steppe fill. */
export function Bud({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="7 1 10 14" width={size} height={(size * 4) / 3} aria-hidden className={cx("overflow-visible", className)}>
      <path d={LEAF_PATH} style={{ fill: "var(--color-steppe)", stroke: "var(--color-leaf-strong)", strokeWidth: 1.5, strokeDasharray: "3 2.5" }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Locked feature = a bud, never a padlock. Tap opens the bud sheet. */
export function BudTile({ title, hint, onClick, className }: { title: ReactNode; hint: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("flex min-h-16 w-full items-center gap-3 rounded-card border-[1.5px] border-dashed border-line-strong p-4 text-left transition-colors active:bg-surface-3", className)}
    >
      <Bud />
      <span className="min-w-0 flex-1">
        <span className="block type-body-strong text-ink-2">{title}</span>
        <span className="block type-caption text-muted">{hint}</span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------- Toggle */

/** Switch row: the whole row is the hit area (role="switch"). */
export function Toggle({ checked, onChange, label, description, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cx("flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left", className)}>
      <span className="min-w-0 flex-1">
        <span className="block type-body-strong text-ink">{label}</span>
        {description && <span className="mt-0.5 block type-caption text-muted">{description}</span>}
      </span>
      <span aria-hidden className={cx("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-160", checked ? "bg-leaf-strong" : "bg-surface-3")}>
        <span
          className={cx(
            "absolute top-0.5 left-0.5 size-[27px] rounded-full bg-white shadow-[0_2px_0_rgba(0,0,0,.12)] transition-transform duration-160 ease-[var(--ease-out)]",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}

/* ---------------------------------------------------------------- TextField */

export type TextFieldProps = Omit<ComponentPropsWithRef<"input">, "size"> & { label: ReactNode; hint?: ReactNode; error?: ReactNode };

export function TextField({ label, hint, error, id, className, ...rest }: TextFieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const note = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-2 block type-label text-ink-2">
        {label}
      </label>
      <input
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={note}
        className={cx(
          "h-[52px] w-full rounded-field bg-surface-2 px-4 type-body text-ink placeholder:text-muted focus:bg-surface focus:shadow-[inset_0_0_0_2px_var(--color-accent)] focus:outline-none",
          !!error && "shadow-[inset_0_0_0_2px_var(--color-danger)]",
        )}
        {...rest}
      />
      {error ? (
        <p id={note} className="mt-1.5 type-caption text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={note} className="mt-1.5 type-caption text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/* --------------------------------------------------------------------- Stat */

export function Stat({ value, unit, caption, size = "l", tile = false, className }: { value: ReactNode; unit?: ReactNode; caption?: ReactNode; size?: "l" | "s"; tile?: boolean; className?: string }) {
  return (
    <div className={cx(tile && "glass p-4", className)}>
      <p className="flex items-baseline gap-1 text-ink">
        <span className={size === "l" ? "type-stat" : "type-stat-s"}>{value}</span>
        {unit && <span className="type-caption font-semibold text-muted">{unit}</span>}
      </p>
      {caption && <p className="mt-1 type-caption text-muted">{caption}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------- Badge */

/** «Ответ AI», «общий совет», «демо-данные», «связано · 20 дней». */
export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex h-6 items-center rounded-tag bg-soft px-2 type-badge text-accent-text", className)}>{children}</span>;
}
