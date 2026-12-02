import Link from "next/link";

const TABS = [
  { key: "goals", href: "/goals/", label: "Цели" },
  { key: "notes", href: "/notes/", label: "Заметки" },
] as const;

/** Segmented «Цели · Заметки» (§5.4): links styled as the kit Segmented. */
export function GoalsTabs({ current }: { current: "goals" | "notes" }) {
  const i = TABS.findIndex((t) => t.key === current);
  return (
    <nav aria-label="Раздел" className="relative mb-6 grid h-10 grid-cols-2 rounded-full bg-surface-2 p-1">
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-full bg-seg-on shadow-[0_2px_0_var(--color-line)]"
        style={{ width: "calc((100% - 8px) / 2)", transform: `translateX(${i * 100}%)` }}
      />
      {TABS.map((t) => {
        const on = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`relative z-10 flex items-center justify-center rounded-full text-[14px] leading-[18px] font-semibold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] ${
              on ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
