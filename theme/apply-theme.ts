import { themes, type Mode } from "./canon-theme.ts";

/**
 * Switching light and dark (docs/plans/phase-2.md, section 2).
 *
 * Two marks on <html>, always set together:
 * - `data-carbon-theme="white|g100"`: what Atelier's render harness checks,
 *   via `parameters.harness.theme` in Storybook.
 * - the class `cds--white` or `cds--g100`: what Carbon's zone CSS reads, so
 *   component tokens (buttons, tags, notifications) switch too.
 */

export const THEME_ATTRIBUTE = "data-carbon-theme";
export const THEME_STORAGE_KEY = "canon-theme";
export type Preference = Mode | "system";

const ALL = Object.values(themes);

export function themeClass(mode: Mode): string {
  return `cds--${themes[mode]}`;
}

/** Sets both marks on the root element. Removes the other theme's class. */
export function applyTheme(root: HTMLElement, mode: Mode): void {
  for (const name of ALL) root.classList.remove(`cds--${name}`);
  root.classList.add(themeClass(mode));
  root.setAttribute(THEME_ATTRIBUTE, themes[mode]);
}

/** Resolves a stored preference against the system setting. */
export function resolveMode(preference: Preference, systemPrefersDark: boolean): Mode {
  if (preference === "light" || preference === "dark") return preference;
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Runs in <head> before first paint, so there's no flash of the wrong theme.
 * Reads the stored choice, falls back to the system setting (which the render
 * harness emulates), and sets both marks. Wrapped in try/catch because storage
 * can be blocked; the system setting still applies then.
 */
export const themeInitScript = `(function(){try{var d=document.documentElement,p="system";try{p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})||"system"}catch(e){}var dark=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var t=dark?${JSON.stringify(
  themes.dark,
)}:${JSON.stringify(themes.light)};${JSON.stringify(ALL)}.forEach(function(n){d.classList.remove("cds--"+n)});d.classList.add("cds--"+t);d.setAttribute(${JSON.stringify(
  THEME_ATTRIBUTE,
)},t)}catch(e){}})();`;
