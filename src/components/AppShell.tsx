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

/** Small leaf marking the active tab (shape cue in addition to colour). */
function LeafMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 10" width="14" height="10" aria-hidden className={className}>
      <path d="M1 9 C2 3 7 0 13 1 C12 7 7 10 1 9Z" fill="currentColor" />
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
  // The Focus tab is a dark («night») screen: dark tab bar there.
  const dark = isActive(pathname, "/focus/");
  // Locked features show a «bud» screen instead of the page (src/lib/unlocks.ts).
  const content = ready ? <LockedGate pathname={pathname}>{children}</LockedGate> : <div aria-busy="true" className="card h-48 animate-pulse" />;

  // Check-in, test and weekly review: full-screen, no chrome.
  if (immersive) return <main className="min-h-dvh">{content}</main>;

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-8 md:border-r md:border-line md:bg-surface md:p-6">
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
                className={`relative flex min-h-11 items-center gap-3 rounded-2xl px-3 font-medium transition-colors ${
                  active ? "bg-soft font-semibold text-link" : "text-ink hover:bg-black/5"
                }`}
              >
                <Icon aria-hidden size={20} strokeWidth={active ? 2.2 : 1.8} />
                {label}
                {active && <LeafMark className="ml-auto text-leaf" />}
              </Link>
            );
          })}
        </nav>
        <p className="mt-auto text-[13px] text-muted">Не является медицинской консультацией</p>
      </aside>

      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-28 md:px-10 md:pt-10 md:pb-12">
        {demo && (
          <p role="note" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted">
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
        <p className="mt-8 text-center text-[13px] text-muted md:hidden">Не является медицинской консультацией</p>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Основная навигация"
        className={`fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] md:hidden ${
          dark ? "border-white/10 bg-night" : "border-line bg-surface"
        }`}
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const { href, label, icon: Icon } = item;
            const active = isTabActive(pathname, item);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 pt-1.5 text-[11px] leading-tight ${
                    active ? `font-semibold ${dark ? "text-link-night" : "text-link"}` : `font-medium ${dark ? "text-night-muted" : "text-muted"}`
                  }`}
                >
                  {active && <LeafMark className={`absolute top-0.5 ${dark ? "text-leaf-light" : "text-leaf"}`} />}
                  <Icon aria-hidden size={24} strokeWidth={active ? 2.2 : 1.8} className="mt-1.5" />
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
