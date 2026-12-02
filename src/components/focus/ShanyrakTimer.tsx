import type { ReactNode } from "react";
import type { OskinStage } from "@/components/brand/Oskin";

/** Stage reached at session progress `p` (0..1): семя → цветёт over one session. */
export function stageAt(p: number): OskinStage {
  return Math.min(4, Math.floor(Math.max(0, Math.min(1, p)) * 5)) as OskinStage;
}

const R = 128;
const C = 2 * Math.PI * R;

/** «Тихий заход идёт» (screen 19): a lavender→mint ring fills as time passes; the time sits inside. */
export function ShanyrakTimer({ progress, label, children, size = 300 }: { progress: number; label?: string; children?: ReactNode; size?: number }) {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <div role={label ? "img" : undefined} aria-label={label} className="relative mx-auto" style={{ width: size, height: size }}>
      <svg viewBox="0 0 300 300" width={size} height={size} aria-hidden className="absolute inset-0">
        <defs>
          <linearGradient id="focus-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#C9B9FA" />
            <stop offset="1" stopColor="#8FE0A8" />
          </linearGradient>
        </defs>
        <circle cx={150} cy={150} r={R} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={16} />
        <circle
          cx={150}
          cy={150}
          r={R}
          fill="none"
          stroke="url(#focus-ring)"
          strokeWidth={16}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - p)}
          transform="rotate(-90 150 150)"
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
        <circle cx={150} cy={150} r={96} fill="rgba(255,255,255,.04)" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
