import Link from "next/link";

/** Segmented control «Открытия · Статистика · Полка знаний» (all live under the Открытия tab). */
export function InsightsTabs({ current }: { current: "insights" | "stats" | "library" }) {
  const item = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-1 text-center text-[13px] leading-tight whitespace-nowrap font-semibold transition-colors ${
        on ? "bg-surface text-ink" : "text-muted hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Раздел" className="flex gap-1 rounded-full bg-soft p-1">
      {item("/insights/", "Открытия", current === "insights")}
      {item("/stats/", "Статистика", current === "stats")}
      {item("/library/", "Полка знаний", current === "library")}
    </nav>
  );
}
