/** Character placeholder (DESIGN-HANDOFF «Персонаж»): one soft sphere, swapped later in one place. */
export function Orb({ size = 56, title, animated = false, glow = false, className = "" }: { size?: number | string; title?: string; animated?: boolean; glow?: boolean; className?: string }) {
  return (
    <span
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`orb inline-block shrink-0 ${animated ? "motion-safe:animate-breathe" : ""} ${className}`}
      style={{ width: size, height: size, boxShadow: glow ? "0 0 32px rgba(201,185,250,.7)" : undefined }}
    />
  );
}
