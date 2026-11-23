/**
 * Canon's one theme file: Canon's own names mapped to IBM Carbon token names.
 *
 * Rules (docs/plans/phase-2.md, sections 1 and 8):
 * - Token NAMES only. No colors, no pixel or rem values, nothing web-only.
 *   The theme maps to Carbon's shared foundation tokens (color, type, spacing
 *   from the IBM Design Language), so a native app can reuse this file later.
 * - Every color token must exist in the Figma snapshot (theme/figma-snapshot.json)
 *   and in @carbon/themes, with the same value in both shipped themes.
 *   tests/theme/drift.test.ts enforces all of this.
 * - After editing, run `npm run theme:css` to regenerate theme/canon-tokens.css.
 */

/** Carbon theme used for each Canon mode. Decided 2026-11-23 (PLAN.md section 9). */
export const themes = {
  light: "white",
  dark: "g100",
} as const;

export type Mode = keyof typeof themes;
export type CarbonThemeName = (typeof themes)[Mode];

/** Color roles. Values are Carbon theme token names. */
export const color = {
  page: "background",
  pageHover: "background-hover",
  surface: "layer-01",
  surfaceHover: "layer-hover-01",
  surfaceSelected: "layer-selected-01",
  quoteSurface: "layer-01",
  quoteBorder: "border-strong-01",
  divider: "border-subtle-01",
  structuralBorder: "border-strong-01",
  text: "text-primary",
  textMuted: "text-secondary",
  textHelper: "text-helper",
  textOnColor: "text-on-color",
  supersededText: "text-secondary",
  icon: "icon-primary",
  iconMuted: "icon-secondary",
  link: "link-primary",
  linkHover: "link-primary-hover",
  interactive: "interactive",
  focus: "focus",
  error: "support-error",
  success: "support-success",
  warning: "support-warning",
  info: "support-info",
  overlay: "overlay",
} as const;

/** Spacing roles. Values are Carbon spacing token names. */
export const spacing = {
  hairline: "spacing-01",
  inline: "spacing-03",
  controlGap: "spacing-04",
  stack: "spacing-05",
  pagePadding: "spacing-05",
  block: "spacing-06",
  section: "spacing-07",
} as const;

/** Type roles. Values are Carbon productive type token names. */
export const type = {
  ui: "body-compact-01",
  reading: "body-02",
  clauseQuote: "body-02",
  sourcePath: "code-01",
  label: "label-01",
  helper: "helper-text-01",
  pageTitle: "heading-04",
  sectionTitle: "heading-03",
} as const;
