/** Slow breathing 4–6: inhale 4 s, exhale 6 s (about 6 breaths a minute). */
export const INHALE_MS = 4000;
export const EXHALE_MS = 6000;
const CYCLE = INHALE_MS + EXHALE_MS;

/** Phase at `elapsed` ms: which half of the cycle and how many breaths are done. */
export function breathPhase(elapsed: number): { inhale: boolean; breaths: number } {
  const t = Math.max(0, elapsed);
  return { inhale: t % CYCLE < INHALE_MS, breaths: Math.floor(t / CYCLE) };
}
