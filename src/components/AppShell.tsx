"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isDemo } from "@/lib/demo";
import { rememberReturn } from "@/lib/returnTo";
import { isTryPath } from "@/lib/challenge";
import { IMMERSIVE, NAV_ITEMS, SIDEBAR_EXTRA, isActive, isTabActive } from "@/lib/nav";
import { Info } from "lucide-react";
import { getProfile } from "@/lib/settings";
import { LockedGate } from "./LockedGate";

/** Brand leaf lying flat (16×10): marks the active tab — a shape cue in addition to colour. */
function LeafMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 10" width="16" height="10" aria-hidden className={className}>
      <path d="M1 9 C2.5 3 8 0 15 1 C13.5 7 8 10.5 1 9Z" style={{ fill: "var(--color-leaf-strong)" }} />
    </svg>
  );
}

const WELCOME = "/welcome/";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  // Onboarding and the public privacy policy work without consent and without navigation.
  const onWelcome = isActive(pathname, WELCOME) || isActive(pathname, "/privacy/");
  // Render page content only after consent is confirmed (no first-run flash).
  // "all" after consent; a single try path (challenge link) for a guest. Content renders only when it matches.
  const [allowed, setAllowed] = useState<"all" | "try" | null>(null);
  const ready = allowed === "all" || (allowed === "try" && isTryPath(pathname));
  const [demo, setDemo] = useState(false);

  // Send first-time users (no consent yet) to onboarding.
  useEffect(() => {
    if (onWelcome) return;
    let alive = true;
    getProfile()
      .then((p) => {
        if (!alive) return;
        // A challenge link opens the test right away; storage still needs consent.
        if (!p && isTryPath(window.location.pathname)) return setAllowed("try");
        if (!p) {
          rememberReturn(`${window.location.pathname}${window.location.search}`);
          return router.replace(WELCOME);
        }
        setAllowed("all");
        return isDemo().then((d) => alive && setDemo(d));
      })
      // Fail closed: if storage can't be read, go to onboarding rather than the app.
      .catch(() => {
        if (alive) router.replace(WELCOME);
      });
    return () => {
      alive = false;
    };
  }, [onWelcome, router, pathname]); // re-check on navigation: a try path must not open the rest of the app

  // Re-check the demo flag on client navigation (e.g. after «убрать» on another screen).
  useEffect(() => {
    if (onWelcome || !ready) return;
    let alive = true;
    isDemo()
      .then((d) => alive && setDemo(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname, onWelcome, ready]);

  // Onboarding and the privacy page are full-screen, without navigation.
  if (onWelcome) return <main>{children}</main>;

  const immersive = IMMERSIVE.some((h) => isActive(pathname, h));
  const tab = NAV_ITEMS.findIndex((item) => isTabActive(pathname, item));
  // Locked features show a «bud» screen instead of the page (src/lib/unlocks.ts).
  const content = ready ? <LockedGate pathname={pathname}>{children}</LockedGate> : <div aria-busy="true" className="card h-48 animate-pulse" />;

  // Check-in, test and weekly review: full-screen, no chrome.
  if (immersive) return <main className="min-h-dvh">{content}</main>;

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-8 md:border-r md:border-glass-border md:bg-surface md:p-6">
        <Link href="/" className="font-display text-[19px] font-bold tracking-[-0.01em] text-ink">
          Focus<span className="text-leaf-deep">AI</span>
        </Link>
        <nav aria-label="Основная навигация" className="flex flex-col gap-1">
          {[...NAV_ITEMS, ...SIDEBAR_EXTRA].map((item) => {
            const { href, label, icon: Icon } = item;
            const active = SIDEBAR_EXTRA.includes(item) ? isActive(pathname, href) : isTabActive(pathname, item);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-11 items-center gap-3 rounded-field px-3 type-body transition-colors ${
                  active ? "bg-soft font-semibold text-accent-text" : "font-medium text-ink hover:bg-surface-2"
                }`}
              >
                <Icon aria-hidden size={20} strokeWidth={2} />
                {label}
                {active && <LeafMark className="ml-auto" />}
              </Link>
            );
          })}
        </nav>
        <p className="mt-auto type-label font-normal text-muted">Не является медицинской консультацией</p>
      </aside>

      <main className="mx-auto w-full max-w-[480px] px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(96px+env(safe-area-inset-bottom)+12px)] md:pt-10 md:pb-12">
        {demo && (
          <p role="note" className="mb-4 inline-flex items-center gap-1.5 type-caption text-muted">
            <Info aria-hidden size={16} />
            <span>
              <strong>Демо-данные.</strong> Пример ·{" "}
              <Link href="/settings/" className="underline underline-offset-2">
                убрать
              </Link>
            </span>
          </p>
        )}
        {content}
        <p className="mt-10 text-center type-caption text-muted md:hidden">Не является медицинской консультацией</p>
      </main>

      {/* Mobile tab bar: dark floating pill, «Скажи» in the centre (DESIGN-HANDOFF, 00-TabBar). */}
      <nav aria-label="Основная навигация" className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] md:hidden">
        <ul className="mx-auto flex h-[68px] max-w-[448px] items-center justify-between rounded-full bg-dark px-2.5 shadow-[0_10px_30px_rgba(26,21,48,0.25)]">
          {NAV_ITEMS.map((item, i) => {
            const { href, label, icon: Icon, center } = item;
            const active = i === tab;
            if (center)
              return (
                <li key={href}>
                  <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className="orb flex size-[54px] items-center justify-center shadow-[0_0_24px_rgba(201,185,250,0.7)]">
                    <Icon aria-hidden size={22} strokeWidth={2.2} className="text-[#1a1530]" />
                  </Link>
                </li>
              );
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-14 w-[62px] flex-col items-center justify-center gap-[3px] text-[10px] leading-3 font-bold ${active ? "text-white" : "text-[#9c94bf]"}`}
                >
                  <Icon aria-hidden size={22} strokeWidth={2} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
