import type { LeafDay, LeafPath } from "@/lib/homeExtras";

const LEAF = "M12 23 C4 17 4 8 12 1 C20 8 20 17 12 23Z";

/** «Путь из листьев»: filled leaves = days with a Минутка. */
export function LeafPathRow({ path }: { path: LeafPath }) {
  return (
    <svg viewBox={`0 0 ${path.total * 22} 24`} width={path.total * 18} height={20} role="img" aria-label={`${path.filled} из ${path.total} листьев`}>
      {Array.from({ length: path.total }, (_, i) => (
        <path
          key={i}
          d={LEAF}
          transform={`translate(${i * 22 - 1} 0) rotate(28 12 12)`}
          fill={i < path.filled ? "var(--color-leaf)" : "none"}
          stroke={i < path.filled ? "none" : "var(--color-leaf-deep)"}
          strokeOpacity={0.45}
          strokeWidth={1.6}
        />
      ))}
    </svg>
  );
}

const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
// Mood 1 → 5: lighter → deeper green. Low mood is a calm pale leaf, never grey or red.
const MOOD_FILL = ["#C9DEC5", "#A9D88E", "#8CC97C", "#4FA36A", "#2F7D4F"] as const;

/** Week strip: 7 leaf-dots coloured by the mood of each day's Минутка. */
export function WeekLeaves({ days }: { days: LeafDay[] }) {
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label="Последние 7 дней">
      {days.map((d) => {
        const [y, m, dd] = d.date.split("-").map(Number);
        const wd = WD[new Date(y!, m! - 1, dd!).getDay()];
        const fill = d.checkin ? (d.mood ? MOOD_FILL[d.mood - 1] : "#8CC97C") : "none";
        return (
          <li key={d.date} className="flex flex-col items-center gap-1">
            <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden>
              <path
                d={LEAF}
                fill={fill}
                stroke={d.checkin ? "none" : "#9FC79A"}
                strokeWidth={1.6}
                strokeDasharray={d.checkin ? undefined : "3 2.5"}
              />
            </svg>
            <span className={`text-[12px] ${d.today ? "font-semibold text-ink" : "text-muted"}`}>{wd}</span>
            <span className="sr-only">{d.checkin ? (d.mood ? `Минутка, настроение ${d.mood} из 5` : "Минутка") : "без Минутки"}</span>
          </li>
        );
      })}
    </ol>
  );
}
