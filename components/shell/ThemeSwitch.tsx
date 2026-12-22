"use client";
/**
 * Light, dark, or follow the system (plan section 2). Stores the choice under
 * the same key the <head> script reads, and sets both theme marks through
 * applyTheme. While on "system", it follows the OS setting live.
 */
import { Asleep, Light, Screen } from "@carbon/icons-react";
import { HeaderGlobalAction, Menu, MenuItemRadioGroup } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import { applyTheme, resolveMode, THEME_STORAGE_KEY, type Preference } from "../../theme/apply-theme.ts";

type Option = { value: Preference; label: string };
const OPTIONS: Option[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Use system setting" },
];
const ICONS = { light: Light, dark: Asleep, system: Screen } as const;
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPreference(): Preference {
  try {
    const p = localStorage.getItem(THEME_STORAGE_KEY);
    return p === "light" || p === "dark" ? p : "system";
  } catch {
    return "system";
  }
}

export function ThemeSwitch() {
  const [preference, setPreference] = useState<Preference>("system");
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<{ x: [number, number]; y: [number, number] }>({ x: [0, 0], y: [0, 0] });

  // The <head> script already set the theme before first paint, so mounting
  // only reads the stored choice. It never re-applies: that would also undo
  // the theme Storybook's toolbar asked for.
  useEffect(() => setPreference(readPreference()), []);

  // While on "system", follow the OS setting when it changes.
  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => applyTheme(document.documentElement, resolveMode("system", media.matches));
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [preference]);

  function choose(next: Preference) {
    setPreference(next);
    setOpen(false);
    applyTheme(document.documentElement, resolveMode(next, window.matchMedia(DARK_QUERY).matches));
    try {
      if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked: the choice still applies for this visit.
    }
  }

  const Icon = ICONS[preference];
  const current = OPTIONS.find((o) => o.value === preference)!;
  return (
    <>
      <HeaderGlobalAction
        ref={button}
        aria-label={`Theme: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        isActive={open}
        onClick={() => {
          const r = button.current?.getBoundingClientRect();
          if (r) setAnchor({ x: [r.left, r.right], y: [r.top, r.bottom] });
          setOpen((o) => !o);
        }}
        tooltipAlignment="end"
      >
        <Icon size={20} />
      </HeaderGlobalAction>
      {/* Only while open: on the server, Carbon's Menu prints itself even when closed, and the page no longer matches. */}
      {open && (
        <Menu label="Theme" open onClose={() => setOpen(false)} x={anchor.x} y={anchor.y} size="md" menuAlignment="bottom-end">
          <MenuItemRadioGroup
            label="Theme"
            items={OPTIONS}
            itemToString={(o) => (o as Option).label}
            selectedItem={current}
            onChange={(o) => choose((o as Option).value)}
          />
        </Menu>
      )}
    </>
  );
}
