import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** Screen header (APP-DESIGN §3, §7): optional «Назад», one caps label, the `display` title, a short lead. */
export function PageHeader({
  title,
  accent,
  lead,
  action,
  back,
}: {
  title: string;
  /** Small caps line above the title (date, «ГЛАВА 1 · ДЕНЬ 21»). Max one per screen. */
  accent?: string;
  lead?: string;
  /** Optional control shown to the right of the title (e.g. a settings link). */
  action?: React.ReactNode;
  /** Href for a Ghost «Назад» above the title. */
  back?: string;
}) {
  return (
    <header className="mb-5">
      {back && (
        <Link href={back} aria-label="Назад" className="mb-3 grid size-10 place-items-center rounded-full bg-chip text-ink">
          <ChevronLeft aria-hidden size={22} />
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {accent && <p className="mb-1 type-label-caps text-muted">{accent}</p>}
          <h1 className="type-display text-ink">{title}</h1>
        </div>
        {action}
      </div>
      {lead && <p className="mt-2 type-body text-muted">{lead}</p>}
    </header>
  );
}
