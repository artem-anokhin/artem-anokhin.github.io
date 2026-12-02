"use client";

import { useId, type ReactNode } from "react";
import { Orb } from "./Orb";

/**
 * The character is not chosen yet (DESIGN-HANDOFF): every hero spot shows the <Orb/> sphere.
 * `Oskin*` names stay so screens keep one import while the character is designed.
 */

export type OskinStage = 0 | 1 | 2 | 3 | 4; // семя, росток, саженец, дерево, цветёт
export type OskinMood = "calm" | "happy" | "sleepy" | "surprised" | "focused" | "tired";
export type OskinProp = "none" | "wave" | "flower" | "clock" | "tea" | "book" | "arms-up";

export const STAGE_NAMES = ["Семя", "Росток", "Саженец", "Дерево", "Цветёт"] as const;

export type OskinProps = {
  stage?: OskinStage;
  mood?: OskinMood;
  prop?: OskinProp;
  /** Accessible label; omit for decorative use. */
  title?: string;
  size?: number | string;
  grain?: boolean;
  animated?: boolean;
  className?: string;
  noGround?: boolean;
};

export function Oskin({ title, size = 160, animated = false, className }: OskinProps) {
  const px = typeof size === "number" ? Math.round(size * 0.7) : size;
  return <Orb size={px} title={title} animated={animated} className={className} />;
}

export function OskinHead({ size = 48, title, className }: { mood?: OskinMood; size?: number; title?: string; className?: string }) {
  return <Orb size={size} title={title} className={className} />;
}

/**
 * Hero scene. Props (stage, mood, prop, grain) are kept for callers; the art is the <Orb/> sphere until the character lands.
 */
export function DawnScene({
  night = false,
  height = 220,
  animated = false,
  title,
  children,
  heroScale = 1,
  fit = "meet",
  className,
}: {
  stage?: OskinStage;
  mood?: OskinMood;
  prop?: OskinProp;
  night?: boolean;
  height?: number;
  animated?: boolean;
  grain?: boolean;
  title?: string;
  children?: ReactNode;
  /** Enlarge Фоку around its ground point (hero screens); 1 = default composition. */
  heroScale?: number;
  /** `meet` (default): disc never cropped; `slice`: cover the box (legacy look). */
  fit?: "meet" | "slice";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  // The character is not chosen yet: the scene shows the <Orb/> sphere on a soft halo.
  const r = 52 * heroScale * (fit === "slice" ? 1.1 : 1);
  return (
    <svg viewBox="0 0 360 220" width="100%" height={height} preserveAspectRatio="xMidYMid meet" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <radialGradient id={`orb-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.45" stopColor="#C9B9FA" />
          <stop offset="1" stopColor="#8FE0A8" />
        </radialGradient>
        <radialGradient id={`halo-${uid}`}>
          <stop offset="0" stopColor="#C9B9FA" stopOpacity={night ? 0.45 : 0.55} />
          <stop offset="1" stopColor="#C9B9FA" stopOpacity="0" />
        </radialGradient>
      </defs>
      {night && (
        <g fill="#fff" opacity={0.6}>
          <circle cx={40} cy={30} r={1.6} />
          <circle cx={120} cy={18} r={1.3} />
          <circle cx={300} cy={26} r={1.7} />
          <circle cx={250} cy={60} r={1.1} />
          <circle cx={70} cy={70} r={1.1} />
        </g>
      )}
      <circle cx={180} cy={116} r={r * 1.9} fill={`url(#halo-${uid})`} />
      <circle cx={180} cy={116} r={r} fill={`url(#orb-${uid})`} className={animated ? "oskin-breathe" : undefined} />
      {children}
    </svg>
  );
}
