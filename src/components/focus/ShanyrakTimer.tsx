import { Oskin, ShanyrakPaths, type OskinMood, type OskinStage } from "@/components/brand/Oskin";

const R = 96;
const C = 2 * Math.PI * R;

/** Stage Өскін reaches at session progress `p` (0..1): семя → цветёт over one session. */
export function stageAt(p: number): OskinStage {
  return Math.min(4, Math.floor(Math.max(0, Math.min(1, p)) * 5)) as OskinStage;
}

/**
 * «Тихий заход» timer: the shanyrak's outer ring fills in apricot as time passes,
 * Өскін grows in the middle. Night surface only.
 */
export function ShanyrakTimer({
  progress,
  label,
  size = 280,
  mood = "focused",
  stage,
}: {
  progress: number;
  label?: string;
  size?: number;
  mood?: OskinMood;
  stage?: OskinStage;
}) {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div className="relative inline-grid max-w-full place-items-center" style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg viewBox="-110 -110 220 220" width={size} height={size} aria-hidden className="max-w-full">
        <circle r={100} fill="#2A3557" />
        <ShanyrakPaths color="rgba(243,246,251,0.16)" />
        <circle
          r={R}
          fill="none"
          stroke="#EE8A4D"
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - p)}
          transform="rotate(-90)"
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <Oskin stage={stage ?? stageAt(p)} mood={mood} size={size * 0.52} animated />
      </div>
    </div>
  );
}
