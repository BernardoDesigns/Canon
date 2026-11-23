/**
 * Canon's theme roles, rendered through --canon-* variables. Switch the theme
 * in the toolbar: every swatch and sample follows, because nothing here holds
 * a raw value.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { color, spacing, type } from "../../theme/canon-theme.ts";

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const label = {
  fontSize: "var(--canon-type-label-font-size)",
  lineHeight: "var(--canon-type-label-line-height)",
  letterSpacing: "var(--canon-type-label-letter-spacing)",
  color: "var(--canon-color-text-muted)",
} as const;

function Colors() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(11rem, 1fr))", gap: "var(--canon-space-stack)" }}>
      {Object.entries(color).map(([role, token]) => (
        <div key={role} style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-hairline)" }}>
          <div
            style={{
              height: "3rem",
              background: `var(--canon-color-${kebab(role)})`,
              border: "1px solid var(--canon-color-structural-border)",
            }}
          />
          <span style={{ ...label, color: "var(--canon-color-text)" }}>{role}</span>
          <span style={label}>{token}</span>
        </div>
      ))}
    </div>
  );
}

function Type() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-block)" }}>
      {Object.entries(type).map(([role, token]) => {
        const v = (p: string) => `var(--canon-type-${kebab(role)}-${p})`;
        return (
          <div key={role} style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-hairline)" }}>
            <span style={label}>
              {role} · {token}
            </span>
            <span
              style={{
                // Only code styles carry a family; the rest inherit Plex Sans from Carbon.
                fontFamily: role === "sourcePath" ? v("font-family") : undefined,
                fontSize: v("font-size"),
                fontWeight: v("font-weight"),
                lineHeight: v("line-height"),
                letterSpacing: v("letter-spacing"),
                color: "var(--canon-color-text)",
              }}
            >
              Returns are accepted within 30 days of delivery.
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Spacing() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-control-gap)" }}>
      {Object.entries(spacing).map(([role, token]) => (
        <div key={role} style={{ display: "flex", alignItems: "center", gap: "var(--canon-space-stack)" }}>
          <span style={{ ...label, width: "12rem" }}>
            {role} · {token}
          </span>
          <div style={{ width: `var(--canon-space-${kebab(role)})`, height: "1rem", background: "var(--canon-color-interactive)" }} />
        </div>
      ))}
    </div>
  );
}

const meta: Meta = {
  title: "Foundation/Tokens",
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ background: "var(--canon-color-page)", color: "var(--canon-color-text)", padding: "var(--canon-space-page-padding)" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

export const ColorRoles: StoryObj = { render: () => <Colors /> };
export const TypeRoles: StoryObj = { render: () => <Type /> };
export const SpacingRoles: StoryObj = { render: () => <Spacing /> };
