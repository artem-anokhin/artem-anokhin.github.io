import { BookOpen, House, Lightbulb, Mic, Settings, Sprout, User, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; also?: readonly string[]; center?: boolean };

/** Сегодня · Инструкция · [Скажи] · Рост · Я. `also` = other sections that light up the same tab. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Сегодня", icon: House, also: ["/checkin/", "/focus/", "/test/", "/breathe/", "/tests/"] },
  { href: "/insights/", label: "Инструкция", icon: Lightbulb, also: ["/library/", "/week/", "/history/", "/stats/"] },
  { href: "/say/", label: "Скажи Фоку", icon: Mic, center: true },
  { href: "/tree/", label: "Рост", icon: Sprout, also: ["/recipe/"] },
  { href: "/settings/", label: "Я", icon: User, also: ["/habits/", "/goals/", "/notes/", "/privacy/"] },
];

/** Extra desktop-sidebar items (mobile reaches them from screens). */
export const SIDEBAR_EXTRA: readonly NavItem[] = [
  { href: "/library/", label: "Полка знаний", icon: BookOpen },
  { href: "/settings/", label: "Настройки", icon: Settings },
];

/** Full-screen «night»/wizard routes: no navigation chrome. */
export const IMMERSIVE: readonly string[] = ["/checkin/", "/test/", "/week/", "/breathe/", "/tests/stroop/", "/tests/memory/"];

/** True when `pathname` belongs to the section `href`. */
export function isActive(pathname: string, href: string): boolean {
  const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`);
  if (href === "/") return pathname === "/" || pathname === "";
  return norm(pathname).startsWith(href);
}

/** Tab highlighted for `pathname` (its own section or one listed in `also`). */
export function isTabActive(pathname: string, item: NavItem): boolean {
  return isActive(pathname, item.href) || (item.also ?? []).some((h) => isActive(pathname, h));
}
