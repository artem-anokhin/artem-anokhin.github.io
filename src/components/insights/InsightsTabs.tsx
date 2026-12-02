import Link from "next/link";

const TABS = [
  { key: "insights", href: "/insights/", label: "Открытия" },
  { key: "stats", href: "/stats/", label: "Статистика" },
  { key: "library", href: "/library/", label: "Полка знаний" },
] as const;

/** Segmented «Открытия · Статистика · Полка знаний» (§5.4): links styled as the kit Segmented. */
export function InsightsTabs({ current, className = "" }: { current: "insights" | "stats" | "library"; className?: string }) {
  const i = TABS.findIndex((t) => t.key === current);
  return (
    <nav aria-label="Раздел" className={`relative grid h-10 grid-cols-3 rounded-full bg-surface-2 p-1 ${className}`}>
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 rounded-full bg-seg-on shadow-[0_2px_0_var(--color-line)]"
        style={{ width: "calc((100% - 8px) / 3)", transform: `translateX(${i * 100}%)` }}
      />
      {TABS.map((t) => {
        const on = t.key === current;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`relative z-10 flex items-center justify-center rounded-full px-1 text-[14px] leading-[18px] font-semibold whitespace-nowrap transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] ${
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
