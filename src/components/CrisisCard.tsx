import { HeartHandshake } from "lucide-react";
import { HELP_LINES } from "@/lib/crisis";

/** Calm, non-blocking help card. */
export function CrisisCard() {
  return (
    <aside role="note" aria-label="Где найти поддержку" className="rounded-[24px] bg-apricot-soft p-5 text-left text-[#1B2540]">
      <div className="flex items-start gap-3">
        <HeartHandshake aria-hidden className="mt-0.5 shrink-0 text-[#2F4FB0]" size={24} />
        <div>
          <p className="font-display text-[17px] font-bold">Похоже, сейчас может быть непросто.</p>
          <p className="mt-1 text-[15px] text-[#566079]">
            Вы не обязаны справляться в одиночку. Поговорить можно бесплатно:
          </p>
          <ul className="mt-3 space-y-2">
            {HELP_LINES.map((l) => (
              <li key={l.phone}>
                <a
                  href={`tel:${l.phone}`}
                  className="inline-flex min-h-11 items-center gap-3 rounded-2xl bg-white px-4 font-semibold text-[#2F4FB0]"
                >
                  <span className="font-display text-xl font-black tabular-nums">{l.phone}</span>
                  <span className="text-sm font-medium text-[#1B2540]">{l.label}</span>
                </a>
              </li>
            ))}
            <li className="text-sm">или психолог вашего вуза</li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
