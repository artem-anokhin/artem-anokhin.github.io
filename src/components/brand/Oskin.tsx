"use client";

import { useId, type ReactNode } from "react";
import { Orb } from "./Orb";

/**
 * Өскін — the brand hero («росток»). Flat drop-shaped crown, big dot eyes, no mouth.
 * Five growth stages, six emotions, optional props (twig arms). Never wilts or looks angry.
 * Drawing kept in a 200×220 box (crown centre ≈ 100,106; ground at y≈212).
 */

export type OskinStage = 0 | 1 | 2 | 3 | 4; // семя, росток, саженец, дерево, цветёт
export type OskinMood = "calm" | "happy" | "sleepy" | "surprised" | "focused" | "tired";
export type OskinProp = "none" | "wave" | "flower" | "clock" | "tea" | "book" | "arms-up";

export const STAGE_NAMES = ["Семя", "Росток", "Саженец", "Дерево", "Цветёт"] as const;

const INK = "#1B2540";
const LEAF = "#4FA36A";
const LEAF_D = "#2F7D4F";
const LEAF_L = "#8CC97C";
const BARK = "#8A5B3C";
const APRICOT = "#EE8A4D";
const BLUSH = "#FFC4A8";
const SHADOW = "#24623D";

const CROWN = "M100 30 C122 50 166 66 166 106 C166 140 136 160 100 160 C64 160 34 140 34 106 C34 66 78 50 100 30Z";

function Crown() {
  return (
    <g>
      <path d={CROWN} transform="translate(4 4)" fill={SHADOW} />
      <path d={CROWN} fill={LEAF} />
      <path d="M166 106 C166 140 136 160 100 160 C77 160 58 152 48 139 C96 144 148 130 164 90 C165 95 166 100 166 106Z" fill={LEAF_D} />
      <path d="M62 80 C70 63 85 49 100 38 C93 54 88 70 86 94 C77 90 68 86 62 80Z" fill={LEAF_L} />
    </g>
  );
}

function Tuft({ angle }: { angle: number }) {
  return (
    <g transform={`translate(100 34) rotate(${angle})`}>
      <path d="M0 2 C-8 -7 -7 -18 0 -26 C7 -18 8 -7 0 2Z" fill={LEAF} />
      <path d="M0 -2 V-20" stroke={LEAF_D} strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}

function Blush() {
  return (
    <g>
      <ellipse cx={71} cy={129} rx={9} ry={5} fill={BLUSH} opacity={0.85} />
      <ellipse cx={129} cy={129} rx={9} ry={5} fill={BLUSH} opacity={0.85} />
    </g>
  );
}

function Eyes({ blink }: { blink?: boolean }) {
  return (
    <g className={blink ? "oskin-blink" : undefined}>
      <ellipse cx={85} cy={112} rx={7} ry={9} fill={INK} />
      <ellipse cx={115} cy={112} rx={7} ry={9} fill={INK} />
      <circle cx={87.6} cy={108.4} r={2.6} fill="#fff" />
      <circle cx={117.6} cy={108.4} r={2.6} fill="#fff" />
      <circle cx={82.8} cy={115.8} r={1.2} fill="#fff" />
      <circle cx={112.8} cy={115.8} r={1.2} fill="#fff" />
    </g>
  );
}

function Face({ mood, animated }: { mood: OskinMood; animated?: boolean }) {
  switch (mood) {
    case "happy":
      return (
        <g>
          <Tuft angle={25} />
          <path d="M77 116 Q85 102 93 116 M107 116 Q115 102 123 116" stroke={INK} strokeWidth={5} strokeLinecap="round" fill="none" />
          <ellipse cx={71} cy={128} rx={10} ry={5.5} fill={BLUSH} opacity={0.95} />
          <ellipse cx={129} cy={128} rx={10} ry={5.5} fill={BLUSH} opacity={0.95} />
          <ellipse cx={46} cy={54} rx={9} ry={4} transform="rotate(-40 46 54)" fill="#A9D88E" />
          <ellipse cx={156} cy={48} rx={9} ry={4} transform="rotate(40 156 48)" fill="#A9D88E" />
        </g>
      );
    case "sleepy":
      return (
        <g>
          <Tuft angle={-40} />
          <ellipse cx={85} cy={113} rx={7} ry={8.5} fill={INK} />
          <ellipse cx={115} cy={113} rx={7} ry={8.5} fill={INK} />
          <path d="M76.5 113.5 A8.5 10 0 0 1 93.5 113.5 Z M106.5 113.5 A8.5 10 0 0 1 123.5 113.5 Z" fill={LEAF} />
          <path d="M77 113.5 Q85 117 93 113.5 M107 113.5 Q115 117 123 113.5" stroke={SHADOW} strokeWidth={3} strokeLinecap="round" fill="none" />
          <Blush />
          <path d="M144 40 H160 L144 58 H160" stroke="#9DB2FF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );
    case "surprised":
      return (
        <g>
          <Tuft angle={0} />
          <path d="M84 20 L77 9 M116 20 L123 9 M100 4 V-6" stroke={APRICOT} strokeWidth={3.4} strokeLinecap="round" />
          <ellipse cx={85} cy={113} rx={9} ry={12} fill={INK} />
          <ellipse cx={115} cy={113} rx={9} ry={12} fill={INK} />
          <circle cx={88.4} cy={108} r={3.2} fill="#fff" />
          <circle cx={118.4} cy={108} r={3.2} fill="#fff" />
          <ellipse cx={85} cy={86} rx={8} ry={3} fill={INK} />
          <ellipse cx={115} cy={86} rx={8} ry={3} fill={INK} />
        </g>
      );
    case "focused":
      return (
        <g>
          <Tuft angle={2} />
          <ellipse cx={85} cy={114} rx={7} ry={5} fill={INK} />
          <ellipse cx={115} cy={114} rx={7} ry={5} fill={INK} />
          <circle cx={87.4} cy={112.4} r={1.8} fill="#fff" />
          <circle cx={117.4} cy={112.4} r={1.8} fill="#fff" />
          <ellipse cx={85} cy={102} rx={8} ry={2.4} fill={INK} />
          <ellipse cx={115} cy={102} rx={8} ry={2.4} fill={INK} />
        </g>
      );
    case "tired":
      return (
        <g>
          <Tuft angle={-65} />
          <ellipse cx={85} cy={119} rx={6} ry={7} fill={INK} />
          <ellipse cx={115} cy={119} rx={6} ry={7} fill={INK} />
          <circle cx={87} cy={116.4} r={1.8} fill="#fff" />
          <circle cx={117} cy={116.4} r={1.8} fill="#fff" />
          <ellipse cx={85} cy={104} rx={8} ry={2.6} transform="rotate(-18 85 104)" fill={INK} />
          <ellipse cx={115} cy={104} rx={8} ry={2.6} transform="rotate(18 115 104)" fill={INK} />
          <ellipse cx={160} cy={176} rx={10} ry={4.6} transform="rotate(40 160 176)" fill={LEAF_L} />
        </g>
      );
    default:
      return (
        <g>
          <Tuft angle={8} />
          <Eyes blink={animated} />
          <Blush />
        </g>
      );
  }
}

function Prop({ prop }: { prop: OskinProp }) {
  const arm = (d: string) => <path d={d} stroke={BARK} strokeWidth={5.5} strokeLinecap="round" fill="none" />;
  switch (prop) {
    case "wave":
      return (
        <g>
          {arm("M158 122 Q178 118 186 100")}
          <ellipse cx={189} cy={92} rx={6} ry={10} transform="rotate(25 189 92)" fill="#6DB77C" />
          <path d="M198 74 Q206 80 203 90 M174 74 Q170 82 176 88" stroke="#9DB2FF" strokeWidth={3} strokeLinecap="round" fill="none" />
        </g>
      );
    case "flower":
      return (
        <g>
          {arm("M156 118 Q176 102 178 82")}
          <circle cx={179} cy={74} r={10} fill={APRICOT} />
          <circle cx={179} cy={74} r={3.6} fill="#FCE9DC" />
        </g>
      );
    case "clock":
      return (
        <g>
          {arm("M42 124 Q24 128 20 142")}
          <circle cx={18} cy={152} r={15} fill="#fff" stroke="#2F4FB0" strokeWidth={3.4} />
          <path d="M18 144 V152 L24 156" stroke="#2F4FB0" strokeWidth={3} strokeLinecap="round" fill="none" />
        </g>
      );
    case "tea":
      return (
        <g>
          {arm("M44 130 Q30 138 28 150")}
          <path d="M8 148 H40 V156 A14 14 0 0 1 26 170 H22 A14 14 0 0 1 8 156Z" fill="#fff" stroke={INK} strokeWidth={2.6} />
          <path d="M40 152 Q49 152 49 158 Q49 164 40 164" stroke={INK} strokeWidth={2.6} fill="none" />
          <path d="M18 140 Q14 134 18 128 M30 140 Q26 134 30 128" stroke="#9DB2FF" strokeWidth={2.6} strokeLinecap="round" fill="none" />
        </g>
      );
    case "book":
      return (
        <g>
          {arm("M44 124 Q30 128 26 140")}
          <path d="M0 142 L24 134 L48 142 V170 L24 162 L0 170Z" fill="#fff" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M24 134 V162" stroke={INK} strokeWidth={2.6} />
          <path d="M6 150 L18 146 M6 157 L18 153 M30 146 L42 150 M30 153 L42 157" stroke="#2F4FB0" strokeWidth={2} strokeLinecap="round" />
        </g>
      );
    case "arms-up":
      return (
        <g>
          {arm("M44 116 Q28 104 26 86 M156 116 Q172 104 174 86")}
          <ellipse cx={25} cy={78} rx={6} ry={10} transform="rotate(-15 25 78)" fill="#6DB77C" />
          <ellipse cx={175} cy={78} rx={6} ry={10} transform="rotate(15 175 78)" fill="#6DB77C" />
        </g>
      );
    default:
      return null;
  }
}

function Flowers() {
  return (
    <g>
      {(
        [
          [66, 84, 7.5],
          [138, 92, 7.5],
          [104, 54, 7.5],
          [130, 142, 6.5],
        ] as const
      ).map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r} fill={APRICOT} />
          <circle cx={x} cy={y} r={r * 0.37} fill="#FCE9DC" />
        </g>
      ))}
      <circle cx={52} cy={122} r={4.6} fill="#fff" />
      <circle cx={152} cy={122} r={4.6} fill="#fff" />
      <circle cx={76} cy={148} r={4} fill="#fff" />
    </g>
  );
}

function Hill() {
  return <path d="M8 214 Q100 170 192 214 Z" style={{ fill: "var(--scene-hill-1, #CBE3C6)" }} />;
}

function Trunk() {
  return (
    <g>
      <path d="M91 212 C92 192 93 174 94 154 L106 154 C107 174 108 192 109 212Z" fill={BARK} />
      <path d="M104 182 Q120 176 127 162" stroke={BARK} strokeWidth={5} strokeLinecap="round" fill="none" />
      <ellipse cx={133} cy={156} rx={12} ry={6} transform="rotate(-35 133 156)" fill={LEAF} />
    </g>
  );
}

function SmallEyes({ cx1, cx2, cy, rx, ry }: { cx1: number; cx2: number; cy: number; rx: number; ry: number }) {
  return (
    <g>
      <ellipse cx={cx1} cy={cy} rx={rx} ry={ry} fill={INK} />
      <ellipse cx={cx2} cy={cy} rx={rx} ry={ry} fill={INK} />
      <circle cx={cx1 + rx * 0.38} cy={cy - ry * 0.4} r={rx * 0.38} fill="#fff" />
      <circle cx={cx2 + rx * 0.38} cy={cy - ry * 0.4} r={rx * 0.38} fill="#fff" />
    </g>
  );
}

function StageArt({ stage, mood, prop, animated }: { stage: OskinStage; mood: OskinMood; prop: OskinProp; animated?: boolean }) {
  if (stage === 0) {
    return (
      <g>
        <Hill />
        <ellipse cx={104} cy={193} rx={32} ry={25} fill="#7E5236" />
        <ellipse cx={100} cy={189} rx={32} ry={25} fill="#A9744F" />
        <path d="M76 182 Q85 168 101 167 Q88 175 82 189Z" fill="#C79570" />
        <SmallEyes cx1={89} cx2={111} cy={190} rx={4.6} ry={5.8} />
      </g>
    );
  }
  if (stage === 1) {
    return (
      <g>
        <Hill />
        <path d="M100 188 V134" stroke={LEAF_D} strokeWidth={7} strokeLinecap="round" />
        <ellipse cx={79} cy={132} rx={24} ry={11} transform="rotate(-25 79 132)" fill="#6DB77C" />
        <ellipse cx={122} cy={122} rx={26} ry={12} transform="rotate(25 122 122)" fill={LEAF} />
        <ellipse cx={103} cy={199} rx={30} ry={17} fill="#7E5236" />
        <ellipse cx={100} cy={196} rx={30} ry={17} fill="#A9744F" />
        <SmallEyes cx1={90} cx2={110} cy={196} rx={4.4} ry={5.6} />
      </g>
    );
  }
  if (stage === 2) {
    return (
      <g>
        <Hill />
        <path d="M96 212 L97 140 L103 140 L104 212Z" fill={BARK} />
        <g transform="translate(36 44) scale(0.64)">
          <Crown />
        </g>
        <SmallEyes cx1={90.5} cx2={109.5} cy={116} rx={4.8} ry={6.2} />
        <ellipse cx={82} cy={126} rx={6} ry={3.4} fill={BLUSH} opacity={0.85} />
        <ellipse cx={118} cy={126} rx={6} ry={3.4} fill={BLUSH} opacity={0.85} />
      </g>
    );
  }
  return (
    <g>
      <Hill />
      <Trunk />
      <g className={animated ? "oskin-breathe" : undefined}>
        <Crown />
        {stage === 4 && <Flowers />}
        <Face mood={mood} animated={animated} />
        <Prop prop={prop} />
      </g>
    </g>
  );
}

export type OskinProps = {
  stage?: OskinStage;
  mood?: OskinMood;
  prop?: OskinProp;
  /** Accessible label; omit for decorative use. */
  title?: string;
  size?: number | string;
  /** Riso grain texture (illustrations only, never UI chrome). */
  grain?: boolean;
  /** Gentle breathe + blink (respects reduced motion via CSS). */
  animated?: boolean;
  className?: string;
  /** Hide the ground mound (e.g. when placed on a scene). */
  noGround?: boolean;
};

/** The character is not chosen yet: every Oskin renders the <Orb/> placeholder. */
export function Oskin({ title, size = 160, animated = false, className }: OskinProps) {
  const px = typeof size === "number" ? Math.round(size * 0.7) : size;
  return <Orb size={px} title={title} animated={animated} className={className} />;
}

/** Previous hero artwork, kept for reference until the new character lands. */
export function OskinArt({ stage = 3, mood = "calm", prop = "none", title, size = 160, grain = false, animated = false, className, noGround = false }: OskinProps) {
  const uid = useId().replace(/:/g, "");
  const fid = `rizo-${uid}`;
  const art = <StageArt stage={stage} mood={mood} prop={prop} animated={animated} />;
  return (
    <svg
      viewBox={noGround ? "-12 -14 224 214" : "-12 -14 224 236"}
      width={size}
      height={typeof size === "number" ? (size * (noGround ? 214 : 236)) / 224 : undefined}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={className}
    >
      {grain && (
        <defs>
          <filter id={fid} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.12  0 0 0 0 0.2  0 0 0 0.12 0" result="na" />
            <feComposite in="na" in2="SourceGraphic" operator="in" result="nc" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="nc" />
            </feMerge>
          </filter>
        </defs>
      )}
      <g filter={grain ? `url(#${fid})` : undefined}>{art}</g>
    </svg>
  );
}

/** Just the crown with a face — for stickers, avatars, small badges. */
export function OskinHead({ size = 48, title, className }: { mood?: OskinMood; size?: number; title?: string; className?: string }) {
  return <Orb size={size} title={title} className={className} />;
}

/** Previous crown avatar, kept with OskinArt. */
export function OskinHeadArt({ mood = "calm", size = 48, title, className }: { mood?: OskinMood; size?: number; title?: string; className?: string }) {
  return (
    <svg viewBox="24 2 152 168" width={size} height={(size * 168) / 152} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} className={className}>
      <Crown />
      <Face mood={mood} />
    </svg>
  );
}

/** Shanyrak (yurt crown) — the brand motif. Drawn centred at 0,0 with R≈100. */
export function ShanyrakPaths({ color = "#fff" }: { color?: string }) {
  return (
    <g fill="none" style={{ stroke: color }} strokeLinecap="round">
      <circle r={96} strokeWidth={8} />
      <circle r={62} strokeWidth={5} />
      <path strokeWidth={4} d="M-22 -58 Q-30 0 -22 58 M0 -62 V62 M22 -58 Q30 0 22 58 M-58 -22 Q0 -30 58 -22 M-62 0 H62 M-58 22 Q0 30 58 22" />
      <path
        strokeWidth={4}
        d="M62 0 H92 M53.7 31 L79.7 46 M31 53.7 L46 79.7 M0 62 V92 M-31 53.7 L-46 79.7 M-53.7 31 L-79.7 46 M-62 0 H-92 M-53.7 -31 L-79.7 -46 M-31 -53.7 L-46 -79.7 M0 -62 V-92 M31 -53.7 L46 -79.7 M53.7 -31 L79.7 -46"
      />
    </g>
  );
}

/** Seeds and sprouts are small drawings: show them bigger and centred in front of the sunrise. */
function artTransform(stage: OskinStage): string {
  const k = stage <= 1 ? 0.95 : stage === 2 ? 0.78 : 0.62;
  const cx = stage <= 1 ? 182 : stage === 2 ? 150 : 112;
  const ground = stage <= 1 ? 162 : 150;
  return `translate(${(cx - 100 * k).toFixed(1)} ${(ground - 212 * k).toFixed(1)}) scale(${k})`;
}

function heroTransform(stage: OskinStage, k: number): string {
  const cx = stage <= 1 ? 182 : stage === 2 ? 150 : 112;
  const ground = stage <= 1 ? 162 : 150;
  return `translate(${cx} ${ground}) scale(${k}) translate(${-cx} ${-ground})`;
}

/** Night illustration palette (dark theme and `.night` screens). Өскін's own colours never change. */
export const SCENE_NIGHT = {
  disc: "#EE8A4D",
  lines: "rgba(15,22,38,.55)",
  hill1: "#1F3D2C",
  hill2: "#17301F",
  stars: 0.7,
} as const;

/**
 * Signature composition «Шаңырақ-рассвет»: a shanyrak disc rising behind a hill,
 * Өскін standing on it. Day = peach disc on sky, night = apricot disc on ink.
 */
export function DawnScene({
  stage = 3,
  mood = "calm",
  prop = "none",
  night = false,
  height = 220,
  animated = false,
  grain = false,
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
  /** Enlarge Өскін around its ground point (hero screens); 1 = default composition. */
  heroScale?: number;
  /** `meet` (default): disc never cropped; `slice`: cover the box (legacy look). */
  fit?: "meet" | "slice";
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  // Colours follow the app theme (--scene-* in globals.css; `.night` sets the night set too).
  // `night` forces the night palette (APP-DESIGN §4.3): apricot moon, dark hills, stars.
  const disc = night ? SCENE_NIGHT.disc : "var(--scene-disc)";
  const lines = night ? SCENE_NIGHT.lines : "var(--scene-lines)";
  const hill1 = night ? SCENE_NIGHT.hill1 : "var(--scene-hill-1)";
  const hill2 = night ? SCENE_NIGHT.hill2 : "var(--scene-hill-2)";
  const stars = night ? SCENE_NIGHT.stars : "var(--scene-stars)";
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      height={height}
      // `meet` keeps the disc and Өскін whole at any width; hills are drawn wider than the
      // viewBox, so they still run edge to edge (the SVG viewport, not the viewBox, clips).
      preserveAspectRatio={fit === "meet" ? "xMidYMax meet" : "xMidYMax slice"}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {(
        <g fill="#F3F6FB" style={{ opacity: stars }}>
          <circle cx={40} cy={30} r={1.6} />
          <circle cx={120} cy={18} r={1.3} />
          <circle cx={300} cy={26} r={1.7} />
          <circle cx={250} cy={60} r={1.1} />
          <circle cx={70} cy={70} r={1.1} />
        </g>
      )}
      <g transform={`translate(${stage <= 1 ? 182 : 250} 150) scale(${stage <= 1 ? 0.7 : 0.95})`}>
        <circle r={100} style={{ fill: disc }} />
        <g className={animated ? "oskin-spin" : undefined}>
          <ShanyrakPaths color={lines} />
        </g>
      </g>
      <path d="M-400 150 H0 Q180 118 360 142 H760 V220 H-400Z" style={{ fill: hill1 }} />
      <path d="M-400 192 H0 Q200 170 360 186 H760 V220 H-400Z" style={{ fill: hill2 }} />
      {grain && (
        <defs>
          <filter id={`dg-${uid}`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.12  0 0 0 0 0.2  0 0 0 0.12 0" result="na" />
            <feComposite in="na" in2="SourceGraphic" operator="in" result="nc" />
            <feMerge>
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="nc" />
            </feMerge>
          </filter>
        </defs>
      )}
      <g transform={heroScale === 1 ? artTransform(stage) : `${heroTransform(stage, heroScale)} ${artTransform(stage)}`} filter={grain ? `url(#dg-${uid})` : undefined}>
        <StageArt stage={stage} mood={mood} prop={prop} animated={animated} />
      </g>
      {children}
    </svg>
  );
}
