import { LEAF_PATH } from "@/components/ui/kit";
import type { LeafDay } from "@/lib/homeExtras";

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

/**
 * The hero's leaf row (LeafProgress S look, §5.6) for the current 7 days: a leaf per day,
 * filled when that day has a Минутка, today outlined. Gaps stay plain outlines (no guilt colours).
 */
export function WeekLeafRow({ days, size = "s" }: { days: LeafDay[]; size?: "s" | "m" }) {
  const [w, h] = size === "m" ? [14, 20] : [10, 14];
  const done = days.filter((d) => d.checkin).length;
  return (
    <div role="img" aria-label={`${done} из ${days.length} листьев за неделю`} className={`flex items-start ${size === "m" ? "gap-2" : "gap-1.5"}`}>
      {days.map((d) => {
        const [y, m, dd] = d.date.split("-").map(Number);
        const wd = WD[new Date(y!, m! - 1, dd!).getDay()];
        return (
          <span key={d.date} className={`flex flex-col items-center gap-1 ${size === "m" ? "w-6" : "w-4"}`}>
            <svg viewBox="7 1 10 14" width={w} height={h} aria-hidden className="overflow-visible">
              <path
                d={LEAF_PATH}
                vectorEffect="non-scaling-stroke"
                style={{
                  fill: d.checkin || d.today ? "var(--color-leaf-strong)" : "none",
                  fillOpacity: d.checkin ? 1 : 0.4,
                  stroke: d.checkin || d.today ? "var(--color-leaf-strong)" : "var(--color-line-strong)",
                  strokeWidth: d.today && !d.checkin ? 2 : 1.5,
                }}
              />
            </svg>
            <span className={d.today ? "text-[13px] leading-4 font-semibold text-ink" : "text-[13px] leading-4 text-muted"}>{wd}</span>
          </span>
        );
      })}
    </div>
  );
}
