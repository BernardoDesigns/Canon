---
title: Phase 2 plan, the host app shell
status: proposed, waiting for owner approval
updated: 2026-11-23
release: 0.3.0
---

# Phase 2: the host app shell

This turns the Phase 2 checklist in [PLAN.md](../PLAN.md#phase-2-host-app-shell-day-4) into a build plan. Nothing here is built yet. Once it's approved, it ships as one PR on its own branch and is released as 0.3.0, following `RELEASING.md`.

## What Phase 2 delivers, in plain English

A real, empty app. You can open it, pick a company (tenant) and move between the four sections: Wiki, Ask, Review, Evals. Each section is a placeholder with a clear "coming in Phase 3" empty state. It looks like your Figma kit in light and dark. Every screen also exists in Storybook, where Atelier's screenshot tool can capture it in both themes without the app ever calling the paid API. Last, the engine, the API, the data reader, sign-in and the raw documents are locked, so Atelier's `/build` loop in Phase 3 can't edit them.

## 1. Design system: Mantine, mirrored from Figma

**Source of truth:** the Figma file "Canon UI Design System" (`QtbRtshObbovURFdM6a5No`), read with the Figma MCP on 2026-11-23.

**What's in the file (this changes how the theme file is built):**

- **There are no Figma variables.** The tokens are styles: 143 paint styles, 92 text styles and 5 effect styles. So "the theme file mirrors the Figma variables" in practice means it mirrors these styles. If you add Figma variables later, the theme file follows them.
- **The kit is built on Mantine 5.10** (the label on every BASE page says "based on v5.10"). We'd install the current Mantine, 9.8.2. Most of the kit's values match Mantine 9's defaults exactly. Two don't:

| Token | Figma kit | Mantine 9 default | Theme file |
|---|---|---|---|
| `dark` palette, 10 shades | `#c1c2c5` `#a6a7ab` `#909296` `#5c5f66` `#373a40` `#2c2e33` `#25262b` `#1a1b1e` `#141517` `#101113` | Mantine 7+ moved to neutral grays (`#c9c9c9` ... `#141414`) | **Override** with the kit's values |
| `spacing.xl` | 24px | 32px | **Override** to 24px |
| The other 12 color palettes (gray, red, pink, grape, violet, indigo, blue, cyan, teal, green, lime, yellow, orange), each 0 to 9 | open-color values | same | Written out anyway, so the file is a full mirror and survives a Mantine default change |
| Spacing xs, sm, md, lg | 10, 12, 16, 20 | same | Written out |
| Font sizes xs to xl | 12, 14, 16, 18, 20, line height 1.55 | same | Written out |
| Headings h1 to h6 | Bold, 34/1.3, 26/1.35, 22/1.4, 18/1.45, 16/1.5, 14/1.5 | same | Written out |
| Shadows xs to xl | 5 layered shadows | same | Written out |
| `other/black`, `other/white` | `#000000`, `#ffffff` | same | Written out |
| `gradients/blue-teal` | blue 5 (`#339af0`) to teal 5 (`#20c997`) | none | Added as `theme.defaultGradient` |

- **Typeface:** the kit uses SF Pro (SF Pro Display Bold for headings). Apple's license doesn't let us serve SF Pro as a web font. Mantine's default font list starts with the system font (`-apple-system, BlinkMacSystemFont, ...`), which *is* SF Pro on Macs and iPhones and falls back to Segoe UI or Roboto elsewhere. So the theme keeps that list. **This replaces the Geist answer from before the switch.** The Zinc base color answer is dropped too: the kit's grays are the palette.
- **Primary color:** blue, Mantine's default and the start of the kit's one gradient. Assumption A3.

**Files:**

- `theme/canon-theme.ts`: the one theme file (`createTheme`), every value above, each group with a comment naming the Figma style it mirrors.
- `theme/figma-snapshot.json`: the style values exactly as read from Figma (name and value pairs). A test checks that the theme file matches it, so a silent drift between Figma and code fails `npm test`. When you retune a token, you change it in Figma, re-run the read (one script, `npm run theme:pull`, which only prints a diff and never writes on its own), then edit the theme file.
- Packages, pinned exactly: `@mantine/core` 9.8.2, `@mantine/hooks` 9.8.2, `@tabler/icons-react` 3.52.0, and dev-only `postcss-preset-mantine` 1.18.0 and `postcss-simple-vars` 7.0.1.
- **No Tailwind.** Mantine styles with its own CSS and CSS modules, and Mantine's docs advise against mixing in Tailwind's reset. The plan's stack row is updated to match.

**Expected drift:** the tokens will match the kit, but component shapes come from Mantine 9, not 5. Inputs, Select and Button changed a little between versions. The kit stays the source of truth for tokens. When a Phase 3 component looks off next to the kit, that's a per-component call for you, logged in the SPEC, never a silent patch. Assumption A4.

## 2. Light and dark with Atelier's render harness

Mantine marks the theme with an attribute, `data-mantine-color-scheme="light|dark"` on `<html>`, never a `dark` class. Atelier's harness (`render/README.md`) already supports this, so no shim and no fake `dark` class:

- **Storybook frames.** The harness loads each story with `globals=theme:light` or `theme:dark` and, by default, checks for a `dark` class. In `.storybook/preview.tsx` we set this once, for every story:
  ```ts
  parameters: { harness: { theme: { attribute: 'data-mantine-color-scheme' } } }
  ```
  The harness then checks that the attribute equals `light` or `dark` and marks the shot `error` on a mismatch. No story may set its own `harness.theme` or its own `theme` global. Storybook merges those settings, so a story-level override breaks the check (README: "Do not use story-level overrides"). A test enforces this (see section 5).
- **Plain app pages.** The harness emulates the browser's light or dark preference and adds a `dark` class, which Mantine ignores. The app uses `defaultColorScheme="auto"`, so Mantine follows the emulated preference and both themes render. Each harness context is a fresh browser, so no remembered choice from the toggle gets in the way. `ColorSchemeScript` goes in `<head>` with `mantineHtmlProps` on `<html>`, so the right theme is set before first paint (no flash, F20).
- **Theme toggle** in the top bar (Tabler sun and moon icons): light, dark, or follow the system. Mantine stores the choice in the browser.
- **Contrast:** the kit's dark text on dark surfaces gets checked against conventions.md (muted text at least `#959590` on dark, structural borders at least 3:1). Kit shade `dark/2` `#909296` is a little darker than that line, so any muted text in dark mode uses `dark/1` or lighter, or you retune it. Flagged as A5.

## 3. Storybook 10

- `storybook` 10.6.8 with `@storybook/nextjs-vite` 10.6.8 and `@storybook/addon-themes` 10.6.8, pinned exactly. (10.6.8 is the version Atelier's harness was checked against.)
- **A `theme` global** with `light` and `dark`, shown as a toolbar switch.
- **A Mantine provider decorator** in `.storybook/preview.tsx`. Every story renders inside `<MantineProvider theme={canonTheme} forceColorScheme={globals.theme}>`, plus the fixture data provider below. `forceColorScheme` makes Mantine write `data-mantine-color-scheme` on `<html>` to match the global, which is exactly what the harness checks.
- Stories live in `stories/`, one per state, as plan 3.1 says.
- `core.allowedHosts: ['.trycloudflare.com']` in `.storybook/main.ts`. Your `devup` already presents Storybook to itself as localhost, so this only matters if you ever run with `DEV_TUNNEL_HOST=public` (failures.md F31). Cheap insurance, A6.
- Scripts: `npm run storybook` (yours to start, I never start it) and `npm run build-storybook`.

## 4. The shell

- `app/layout.tsx`: `MantineProvider`, `ColorSchemeScript`, the theme.
- `app/[tenant]/layout.tsx`: Mantine `AppShell` with a header (product name, tenant switcher, theme toggle) and a navbar (Wiki, Ask, Review, Evals, each with a Tabler icon). On small screens the navbar collapses behind a burger button.
- `app/[tenant]/{wiki,ask,review,evals}/page.tsx`: empty pages, each with an empty state that names the surface and what it will do.
- `app/page.tsx` redirects to the first tenant in `config/tenants.yaml`.
- **The tenant comes from the URL only**, the same rule as the API. Switching tenant is a navigation to the other tenant's URL. Nothing typed or loaded carries across, which matches S4's "discard silently when switching tenant" rule. An unknown tenant in the URL gets a 404 page, via the engine's existing `assertTenant()`.
- The tenant switcher lists names from `config/tenants.yaml` only (names, never content), so it needs no sign-in. Page-level sign-in arrives with the first surface that shows tenant content. See question Q1.
- Shell components live in `components/shell/`, which stays open for Atelier to edit.
- `allowedDevOrigins: ['*.trycloudflare.com']` in `next.config.ts`, so the app hydrates through the `cc` tunnel (F19).

## 5. Fixtures, and proving stories never call the API

**Fixtures** (`lib/kb/fixtures/`, built now, then locked):

- `npm run fixtures:build` writes committed JSON from real engine output: both tenants' indexes, a handful of real pages (a superseded clause, a conflict, a flagged source), the replay answers already in `demo/responses.json` (answered, multiple citations, escalated, as-of past date), the latest eval run per tenant, and a few sample review decisions. Like `demo:build`, it reads every file back and fails loudly if a write didn't land.
- `fixtureClient(tenant, scenario)` has exactly the same shape as the real `kbClient`. `scenario` is `ok`, `loading` (a promise that never resolves), `error` or `empty`, so Phase 3 stories can show every state from the S1 to S8 table.
- **One seam:** UI code never imports `kbClient` directly. It reads a client from `KbClientProvider` (React context). The app provides the real one, Storybook provides the fixture one. Stories therefore have no path to `fetch`.
- Fixtures are per tenant and never mixed. A test checks that no fixture file contains another tenant's canary text.

**The Storybook network-block test** (plan 7.1), `npm run test:storybook`:

1. Builds Storybook to `storybook-static/`.
2. Serves that folder from a small static server the test itself starts on a random local port and stops at the end. It's not a dev server and it isn't left running (A7).
3. Opens every story in the built index, in both themes, in headless Chromium with Playwright. Any request to a non-local host is blocked and recorded. **The test fails if anything tries `api.anthropic.com`**, or any other outside host.
4. Also fails if the built bundle contains `api.anthropic.com`, `ANTHROPIC_API_KEY`, or any import from `engine/` or `lib/kb/server`.
5. Also checks that every story's `<html>` carries the requested `data-mantine-color-scheme`, and that no story sets its own `theme` global or `harness.theme`. This is the same theme check the harness makes, run before Atelier ever sees the stories.

New dev packages, pinned: `@playwright/test` and Chromium. This is the heaviest addition. A lighter option (static bundle scan only, no browser) catches less: it can't see a request made at runtime. I recommend the browser version.

## 6. Locking the protected paths

Atelier has two layers, and Canon needs both:

- `~/.claude/atelier/guardrails/lane-guard-init.sh <repo>` adds Atelier's four defaults (`/auth/**`, `/api/**`, `/payments/**`, `/lib/shared/**`) to `.claude/settings.json` as deny rules. Its `/api/**` rule is anchored at the repo root, so **it does not cover `app/api/`**.
- `.claude/lane-rules.json` holds Canon's own list, enforced by Atelier's `lane-guard.sh` hook:
  ```json
  { "protected": ["engine/", "app/api/", "lib/kb/", "auth/", "raw/"] }
  ```

Order matters, because `lib/kb/fixtures/` gets built in this PR: fixtures first, locks last, in the final commit. `.claude/settings.json` is committed (it holds no secrets). `settings.local.json` stays local and untouched. `CLAUDE.md`'s protected paths section gets a pointer to `lane-rules.json`.

After the lock, regenerating fixtures (`npm run fixtures:build`) means a plain Claude Code session with your OK, same as any engine change.

## 7. Checks before the PR

Everything from the handoff: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build`. Plus `npm run build-storybook` and `npm run test:storybook`. Phase 2 adds no model calls, so the cost table doesn't change and no live run happens.

**The exit check needs you:** run `cc` and confirm the app loads and responds to clicks through the tunnel, then run Storybook and look at the shell in both themes. I don't start servers or tunnels.

## 8. Release

Changelog entries go under `[Unreleased]` as the work lands. When you say go, it becomes 0.3.0 ("the app shell"), with a README note for someone who's never opened a terminal.

## Assumptions

- **A1** One PR for all of Phase 2, with fixtures and the lock as separate commits inside it. It should stay readable (mostly config, a theme file, a few small components). If the diff passes about 800 lines excluding the lockfile and fixture JSON, I'll split it into "theme + shell + Storybook" and "fixtures + network test + lock".
- **A2** Mantine 9.8.2 (current) rather than the kit's 5.10. Version 5 is years out of support and doesn't support React 19.
- **A3** Primary color is blue.
- **A4** Component shapes follow Mantine 9. Per-component drift from the v5 kit is decided in each Phase 3 SPEC.
- **A5** Muted text in dark mode uses `dark/1` or lighter to pass conventions.md, unless you retune `dark/2`.
- **A6** Storybook allows `.trycloudflare.com` hosts even though `devup` doesn't need it today.
- **A7** The network test starts and stops its own throwaway static server inside the test. That's different from the dev server and tunnel rule in your global instructions, which I read as covering `next dev`, Storybook dev and tunnels.
- **A8** The tenant switcher shows tenant names without sign-in, since names come from config and aren't tenant content.

## Questions for you

- **Q1** Page-level sign-in: should the shell already require sign-in in non-demo mode, or wait for the first surface (S1, wiki page) that shows tenant content? I lean toward waiting, since the shell shows no content yet.
- **Q2** Any components or patterns from the kit's EXAMPLES / Navbar page you want the shell to follow? I'd match its navbar if you say so. Otherwise I'll use Mantine's stock AppShell with the kit's tokens.
- **Q3** OK to add Playwright and Chromium for the network-block test (section 5)?
