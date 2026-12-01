import type { SphereKey } from "@/lib/checkin";

/**
 * Brand fills for content cards («Степной сад»): soft blue, steppe green, apricot, night.
 * Ink classes keep ≥4.5:1 contrast on their fill in light and dark appearance.
 */
export type Tone = "soft" | "steppe" | "apricot" | "night";

export const TONE: Record<Tone, { fill: string; ink: string; spine: string }> = {
  soft: { fill: "bg-soft", ink: "text-link", spine: "bg-accent" },
  steppe: { fill: "bg-steppe", ink: "text-s-activity-ink", spine: "bg-leaf" },
  apricot: { fill: "bg-apricot-soft", ink: "text-s-food-ink", spine: "bg-apricot" },
  night: { fill: "bg-night", ink: "text-night-ink", spine: "bg-night-2" },
};

/** Sphere → brand tone (replaces the old per-sphere rainbow squares). */
export const SPHERE_TONE: Record<SphereKey, Tone> = {
  sleep: "soft",
  work: "soft",
  food: "apricot",
  caffeine: "apricot",
  rest: "apricot",
  activity: "steppe",
  mind: "steppe",
};

/** Leaf-drop shape (brand: no sharp corners, leaves instead of squares). */
export const LEAF = "rounded-[0_70%_0_70%]";
