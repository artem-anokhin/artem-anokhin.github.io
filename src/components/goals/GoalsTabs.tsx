import Link from "next/link";

/** Segmented control between «Цели» and «Заметки» (brand pill segmented control). */
export function GoalsTabs({ current }: { current: "goals" | "notes" }) {
  const item = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-11 flex-1 items-center justify-center rounded-full text-[15px] font-semibold transition-colors ${
        on ? "bg-surface text-ink" : "text-link"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Раздел" className="mb-5 flex gap-1 rounded-full bg-soft p-1">
      {item("/goals/", "Цели", current === "goals")}
      {item("/notes/", "Заметки", current === "notes")}
    </nav>
  );
}
