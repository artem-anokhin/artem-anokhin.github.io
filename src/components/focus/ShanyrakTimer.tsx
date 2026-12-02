import { DawnScene, type OskinMood, type OskinProp, type OskinStage } from "@/components/brand/Oskin";

/** Stage Өскін reaches at session progress `p` (0..1): семя → цветёт over one session. */
export function stageAt(p: number): OskinStage {
  return Math.min(4, Math.floor(Math.max(0, Math.min(1, p)) * 5)) as OskinStage;
}

// The ring is clipped to the horizon: the near hill crest sits around y≈130 in the scene.
const HORIZON = 130;

/** Disc geometry inside DawnScene's 360×220 viewBox (mirrors its transform). */
function disc(stage: OskinStage) {
  return stage <= 1 ? { cx: 182, cy: 150, r: 70 } : { cx: 250, cy: 150, r: 95 };
}

/**
 * «Тихий заход идёт» (APP-DESIGN §7.7): the night dawn scene, the shanyrak disc slowly turns,
 * Өскін breathes, and a 4 px leaf-green ring traces the visible arc of the disc as time passes
 * (from the left horizon over the top to the right one — the moon's path).
 */
export function ShanyrakTimer({
  progress,
  label,
  height = 280,
  mood = "focused",
  prop = "clock",
  stage = 3,
  animated = true,
}: {
  progress: number;
  label?: string;
  height?: number;
  mood?: OskinMood;
  prop?: OskinProp;
  stage?: OskinStage;
  animated?: boolean;
}) {
  const p = Math.max(0, Math.min(1, progress));
  const { cx, cy, r } = disc(stage);
  const R = r + 7;
  const lift = Math.asin(Math.min(1, (cy - HORIZON) / R));
  const x0 = cx - R * Math.cos(lift);
  const x1 = cx + R * Math.cos(lift);
  const y = cy - R * Math.sin(lift);
  const arc = `M${x0.toFixed(1)} ${y.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y.toFixed(1)}`;
  return (
    <div role={label ? "img" : undefined} aria-label={label} className="w-full">
      <DawnScene night stage={stage} mood={mood} prop={prop} height={height} animated={animated} heroScale={stage === 0 ? 1.6 : 1}>
        <path d={arc} fill="none" stroke="rgba(243,246,251,.12)" strokeWidth={4} strokeLinecap="round" />
        {p > 0 && (
          <path
            d={arc}
            fill="none"
            stroke="#5DBB7A"
            strokeWidth={4}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - p}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        )}
      </DawnScene>
    </div>
  );
}
