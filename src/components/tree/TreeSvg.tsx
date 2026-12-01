"use client";

import { Oskin, type OskinStage } from "@/components/brand/Oskin";

/**
 * The user's tree is the brand hero Өскін. Kept as a thin wrapper so existing screens keep working.
 * Өскін never wilts: after silent days he just waits (sleepy face), and every leaf stays.
 */
export function TreeSvg({ stage, wilting, title }: { stage: number; wilting: boolean; title: string }) {
  const s = Math.max(0, Math.min(4, Math.round(stage))) as OskinStage;
  return <Oskin stage={s} mood={wilting ? "sleepy" : stage >= 4 ? "happy" : "calm"} title={title} size="100%" grain animated />;
}
