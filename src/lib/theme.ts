/**
 * Appearance: «Системная» follows the phone, or the user pins light/dark.
 * Stored in localStorage (a device preference, not personal data) so the
 * inline script in layout.tsx can apply it before the first paint — no flash.
 */
export type Theme = "system" | "light" | "dark";
export const THEME_KEY = "focusai-theme";
export const THEMES: readonly { value: Theme; label: string }[] = [
  { value: "system", label: "Системная" },
  { value: "light", label: "Светлая" },
  { value: "dark", label: "Тёмная" },
];

export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(t: Theme): void {
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme;
  else root.dataset.theme = t;
  try {
    if (t === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
}

/** Runs inline in <head> before paint. Keep in sync with THEME_KEY. */
export const THEME_BOOT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;
