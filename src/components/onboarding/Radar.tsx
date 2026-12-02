import type { SphereKey } from "@/lib/checkin";
import { LOW_SPHERE, WHEEL } from "@/lib/startMap";

type Values = Partial<Record<SphereKey, number>>;

const CX = 160;
const CY = 150;
const R = 100;
const SHORT: Record<SphereKey, string> = { sleep: "Сон", food: "Питание", caffeine: "Кофеин", mind: "Состояние", activity: "Активность", work: "Учёба", rest: "Отдых" };

function point(i: number, v: number, r = R): [number, number] {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / WHEEL.length;
  return [CX + Math.cos(a) * r * (v / 10), CY + Math.sin(a) * r * (v / 10)];
}
const poly = (vals: number[]) => vals.map((v, i) => point(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");

/** Radar of the 7 spheres (1–10). Spheres at or below LOW_SPHERE are highlighted; `before` draws the start map under «сейчас». */
export function Radar({ values, before }: { values: Values; before?: Values }) {
  const v = WHEEL.map((w) => values[w.key] ?? 0);
  const label = `Радар 7 сфер: ${WHEEL.map((w) => `${w.label.toLowerCase()} ${values[w.key] ?? "—"}`).join(", ")}`;
  return (
    <svg viewBox="0 0 320 300" width="100%" style={{ maxWidth: 340 }} role="img" aria-label={label} className="mx-auto block">
      {[2, 4, 6, 8, 10].map((l) => (
        <polygon key={l} points={poly(WHEEL.map(() => l))} fill="none" stroke="var(--color-line-strong)" strokeWidth={1} />
      ))}
      {WHEEL.map((w, i) => {
        const [x, y] = point(i, 10);
        return <line key={w.key} x1={CX} y1={CY} x2={x} y2={y} stroke="var(--color-line-strong)" strokeWidth={1} />;
      })}
      {before && <polygon points={poly(WHEEL.map((w) => before[w.key] ?? 0))} fill="none" stroke="#9c94bf" strokeWidth={2} strokeDasharray="4 4" />}
      <polygon points={poly(v)} fill="rgba(201,185,250,.45)" stroke="#5B4BC4" strokeWidth={2.5} strokeLinejoin="round" />
      {WHEEL.map((w, i) => {
        const val = values[w.key];
        if (val === undefined) return null;
        const [x, y] = point(i, val);
        const low = val <= LOW_SPHERE;
        return <circle key={w.key} cx={x} cy={y} r={low ? 6 : 4} fill={low ? "#E8679A" : "#5B4BC4"} stroke="#fff" strokeWidth={2} />;
      })}
      {WHEEL.map((w, i) => {
        const [x, y] = point(i, 10, R + 26);
        const val = values[w.key];
        const low = val !== undefined && val <= LOW_SPHERE;
        return (
          <text key={w.key} x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={low ? 800 : 700} fill={low ? "var(--color-low)" : "currentColor"}>
            {SHORT[w.key]} {val ?? "—"}
          </text>
        );
      })}
    </svg>
  );
}
