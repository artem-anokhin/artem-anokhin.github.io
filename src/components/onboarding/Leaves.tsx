/** Onboarding progress as small leaves (brand: no bars). Decorative; pair with sr-only text. */
export function LeafProgress({ total, current, night = false }: { total: number; current: number; night?: boolean }) {
  const on = night ? "#8CC97C" : "#4FA36A";
  const off = night ? "rgba(243,246,251,.35)" : "#9FC79A";
  return (
    <svg aria-hidden viewBox={`0 0 ${total * 22} 22`} width={total * 22} height={22} className="shrink-0">
      {Array.from({ length: total }, (_, i) => {
        const cx = 11 + i * 22;
        const now = i === current;
        const filled = i <= current;
        return (
          <ellipse
            key={i}
            cx={cx}
            cy={11}
            rx={now ? 9.5 : 8}
            ry={now ? 5.4 : 4.4}
            transform={`rotate(-30 ${cx} 11)`}
            fill={filled ? on : "none"}
            stroke={filled ? "none" : off}
            strokeWidth={2}
            className="transition-all duration-300"
          />
        );
      })}
    </svg>
  );
}

/** Leaf with a check mark — the «selected» sign on onboarding chips. */
export function LeafCheck({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0 animate-pop">
      <path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16Z" fill="#FFFFFF" />
      <path d="M8.5 12.5l2.6 2.6 4.6-5.2" fill="none" stroke="#2F7D4F" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Empty leaf outline for unselected chips (keeps chip width stable). */
export function LeafOutline({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="shrink-0">
      <path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16Z" fill="none" stroke="#9FC79A" strokeWidth={1.8} />
    </svg>
  );
}
