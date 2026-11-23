---
title: Phase 2 plan, the host app shell
status: proposed, waiting for owner approval
updated: 2026-11-23
release: 0.3.0
design_system: IBM Carbon v11
---

# Phase 2: the host app shell

This turns the Phase 2 checklist in [PLAN.md](../PLAN.md#phase-2-host-app-shell-day-4) into a build plan. Nothing here is built yet. Once it's approved, it ships as one PR on its own branch and is released as 0.3.0, following `RELEASING.md`.

## What Phase 2 delivers, in plain English

A real, empty app. You can open it, pick a company (tenant) and move between the four sections: Wiki, Ask, Review, Evals. Each section is a placeholder with a clear "coming in Phase 3" empty state. It is built from IBM Carbon, in a light and a dark theme. Every screen also exists in Storybook, where Atelier's screenshot tool can capture it in both themes without the app ever calling the paid API. Last, the engine, the API, the data reader, sign-in and the raw documents are locked, so Atelier's `/build` loop in Phase 3 can't edit them.

## 1. Design system: IBM Carbon v11

**Why Carbon:** a real test of Atelier against a mature, governed system that isn't shadcn. Carbon's Figma kit and React library come from the same team, the kit uses real Figma variables with themes as modes, and both are free and open source.

### Figma files (Bernardo's copies)

| File | Used for | Link |
|---|---|---|
| Carbon web kit | Components. The main reference for v1 | https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763 |
| Type sets | Type styles | https://www.figma.com/design/PauR83PneBzWF199Fddu0C/IBM%C2%AE-Carbon-Type-Sets---Carbon-Design-System---Canon?node-id=129-2 |
| Color | The IBM color palette | https://www.figma.com/design/dEY4ULhhgCzptJP5D09Cze/IBM%C2%AE-Color-Library---Canon?node-id=129-2 |
| UI icons | Checking icon names and use | https://www.figma.com/design/OtF8NNU1eQoFwMJc1heTC9/IBM%C2%AE-UI-Icon-Library---Canon?node-id=63603-252 |
| Pictograms | Checking pictogram names and use | https://www.figma.com/design/8U5pbTo6JM2sjxtSYLpahL/IBM%C2%AE-Pictogram-Library---Canon?node-id=20555-238 |
| Carbon Native Mobile | A future native iOS and Android app. Not used to build v1 | https://www.figma.com/design/CRo3InJsjBUeMZWhp2cD1l/IBM%C2%AE-Carbon-Native-Mobile---Carbon-Design-System---Canon?node-id=58-2763 |

### What's in the files (read with the Figma MCP on 2026-11-23)

- **Web kit:** 21 variable collections. The one that matters most is **Theme: 548 variables with four modes**, White, Gray 10, Gray 90 and Gray 100. Its groups match Carbon's code tokens by name (Background, Layer, Layer accent, Field, Border, Text, Link, Icon, Button, Support, Focus, Notification, Tag, AI and more). There is also a Spacing collection (`spacing-01` to `spacing-13`), Breakpoint (SM 320, MD 672, LG 1056, XL 1312, Max 1584) and several AI collections.
- **Color library:** one collection, Colors, 245 variables (Blue 10 to 100, Gray 10 to 100 and so on).
- **The theme variables point at the color library.** For example `background` is White in the White theme and Gray 100 in the Gray 100 theme. A spot check of seven tokens across all four modes matched Carbon's published values exactly.

### Code

Pinned exactly (current versions on 2026-11-23):

| Package | Version | For |
|---|---|---|
| `@carbon/react` | 1.121.0 | Components (this is Carbon v11) |
| `@carbon/styles` | 1.120.0 | Sass styles and themes |
| `@carbon/icons-react` | 11.92.0 | Icons, from npm, never exported from Figma |
| `@carbon/pictograms-react` | 11.114.0 | Pictograms for empty states, from npm |
| `@ibm/plex-sans`, `@ibm/plex-mono` | 2.0.0, 2.5.0 | IBM Plex, served from the app itself |
| `sass` (dev) | 1.108.2 | Compiles Carbon's styles |
| `@carbon/themes`, `@carbon/colors`, `@carbon/layout`, `@carbon/type` (dev) | 11.86.0, 11.62.0, 11.63.0, 11.71.0 | The token values as plain data, for the drift test |

Notes:

- `@carbon/react` asks for its sibling packages with a loose version range. We pin them at the top level and commit the lockfile, and a guardrail test fails if two copies of a Carbon package end up installed.
- **Fonts:** Carbon's styles can load Plex from an IBM server by default. We turn that off and serve Plex from the npm packages, so the app makes no outside request for fonts. The network-block test in section 5 fails if this ever regresses.
- Carbon's components need the browser, so each one we use is wrapped in a small client component in `components/`. Pages stay server-rendered where they can.
- No Tailwind and no other component library.

### The theme file and the drift test

- **`theme/canon-theme.ts`** is the one theme file. It maps Canon's own names to Carbon's token names, and it names the two themes. For example: `quoteSurface -> layer-01`, `quoteBorder -> border-strong-01`, `supersededText -> text-secondary`, `pagePadding -> spacing-05`, `clauseQuoteType -> body-02`, `sourcePathType -> code-01`. It holds **token names only: no hex colors, no pixel values, nothing that only exists on the web.** (Rule 2 in section 8.)
- A small script turns that file into CSS variables (`--canon-quote-surface: var(--cds-layer-01)`) that components use. A test fails if the generated file is stale.
- **`theme/figma-snapshot.json`** holds the values read from Figma: the web kit's Theme collection (White and Gray 100 modes) and Spacing collection, and the color library's Colors collection.
- **The drift test** (`npm test`, offline) fails, naming the token, when:
  1. the theme file names a token that isn't in the Figma snapshot, or isn't in the installed Carbon packages;
  2. a token the theme file uses has a different value in Figma than in the installed Carbon package, in either theme;
  3. a color in the color library differs from `@carbon/colors`;
  4. the theme file contains a raw color or pixel value.
- **Refreshing the snapshot** needs the Figma MCP, so it is a Claude Code step, not an npm script: you ask, I re-read the two files, show you the diff, and commit the new snapshot. The test then tells us what the theme file has to follow. So an edit in Figma, or a Carbon upgrade, can't slip through silently.
- The Type sets, UI icons and Pictograms files are references for names and use. They aren't part of the drift test.

## 2. Themes: which two, and how the switch works with Atelier's harness

### Proposal: White is light, Gray 100 is dark

| | Light | Dark |
|---|---|---|
| **Proposed** | **White** | **Gray 100** |
| Alternative | Gray 10 | Gray 90 |

Why this pair:

- **White.** Canon is a reading product: wiki pages, quoted clauses, answers. On White the page is white and anything on a layer (a quote block, an answer card, a table) sits on a light gray layer. The verbatim quote, the one thing the responder may cite, becomes a visible surface with no extra styling. On Gray 10 it's the reverse (gray page, white cards), which suits dashboards more than long reading.
- **Gray 100.** The darkest theme, with the strongest text contrast. It is Carbon's own pairing with White. Gray 90 is a softer dark that Carbon mostly uses for a dark zone inside a light page.
- Because the theme file holds token names and not colors, changing the pair later is a two-word edit. The drift test already carries all four modes in the Figma file.
- The header follows the page theme in Phase 2. Carbon also allows a dark header on a light page. That's a look decision for you, noted as A3.

### How the switch works

Carbon doesn't use a `dark` class. Its themes are sets of CSS variables that you apply to a selector. We apply them through one attribute on `<html>`: `data-carbon-theme="white"` or `data-carbon-theme="g100"`.

- **Storybook frames.** The harness loads each story with `globals=theme:light` or `theme:dark`. A decorator in `.storybook/preview.tsx` (`withThemeByDataAttribute` from `@storybook/addon-themes`) turns that global into `data-carbon-theme` on `<html>`. Then one setting, for every story, tells the harness what to check, using the option its README documents for systems that use other words:
  ```ts
  parameters: {
    harness: { theme: { attribute: 'data-carbon-theme', values: { light: 'white', dark: 'g100' } } },
  }
  ```
  The harness then asserts the attribute before each shot and marks the shot `error` on a mismatch. We don't use `data-theme` (the harness writes that itself and refuses to check it), and we don't fake a `dark` class. No story may set its own `harness.theme` or `theme` global, because Storybook merges those and breaks the check. A test enforces that (section 5).
- **Plain app pages.** The harness emulates the browser's light or dark preference. A tiny script in `<head>` sets `data-carbon-theme` before first paint, from the stored choice or else from that preference, so both themes render and there's no flash (F20). The harness also adds a `dark` class to `<html>`, which Carbon ignores. Each harness context is a fresh browser, so no stored choice interferes.
- **Theme switch** in the header: light, dark, or follow the system.
- **Breakpoints.** The harness shoots at 375, 768 and 1280. Those land in Carbon's sm (320+), md (672+) and lg (1056+) ranges, so every Carbon breakpoint we design for gets a shot.
- **Contrast.** In Gray 100, Carbon's `text-secondary` (`#c6c6c6`) and `text-helper` clear the conventions.md line for muted text on dark. Dividers that carry structure use `border-strong`, not `border-subtle`, to meet the 3:1 rule. `text-placeholder` is below the line and is never used for real information. The build checks each of these by measurement, not by eye.

## 3. Storybook 10

- `storybook`, `@storybook/nextjs-vite` and `@storybook/addon-themes`, all 10.6.8, pinned (the version Atelier's harness was checked against).
- A `theme` global with `light` and `dark`, shown as a toolbar switch, plus the decorator above. Carbon needs no provider component, so the decorators are just two: the theme attribute, and the fixture data provider from section 5.
- Stories live in `stories/`, one per state.
- `core.allowedHosts: ['.trycloudflare.com']` in `.storybook/main.ts` (failures.md F31). Your `devup` already presents Storybook to itself as localhost, so this only matters with `DEV_TUNNEL_HOST=public`.
- Scripts: `npm run storybook` (yours to start) and `npm run build-storybook`.

## 4. The shell: Carbon's UI shell

- `app/layout.tsx`: Carbon styles, Plex, the theme script.
- `app/[tenant]/layout.tsx`: Carbon's **UI shell**.
  - **Header:** product name with the current tenant's name always visible beside it, a skip-to-content link, the theme switch, and a button that opens the right panel.
  - **Left panel (side nav):** Wiki, Ask, Review, Evals, each with a Carbon icon. At phone width it collapses behind the header's menu button.
  - **Right panel:** the tenant switcher, using Carbon's switcher pattern. Later it can hold the account menu.
- `app/[tenant]/{wiki,ask,review,evals}/page.tsx`: empty pages, each with an empty state (a Carbon pictogram, the section's name and what it will do).
- `app/page.tsx` redirects to the first tenant in `config/tenants.yaml`.
- **The tenant comes from the URL only**, same rule as the API. Switching tenant is a navigation to the other tenant's URL, so nothing typed or loaded carries across. An unknown tenant gets a 404 page.
- **Sign-in waits** for the first section with real company content (your answer to Q1). The shell shows only tenant names from config.
- `allowedDevOrigins: ['*.trycloudflare.com']` in `next.config.ts`, so the app hydrates through the `cc` tunnel (F19).
- Shell components live in `components/shell/`, open for Atelier to edit.

### Carbon patterns for Phase 3 (recorded now so each SPEC starts from them)

| Surface | Carbon pattern |
|---|---|
| App frame | UI shell: header, left panel, right panel |
| S4 answer card | **AI label** and **AI layer** on the model-written answer, with the **AI explainability popover** showing the model (`claude-sonnet-5-5`), the grounding check result, the clauses it was given, the as-of date, and tokens and cost |
| S4 citations | Outside the AI layer on purpose. A quote is copied from the source, not written by the model, and the card should show that difference |
| S1 wiki page | Clause summaries are written by Claude at compile time, so they carry the AI label. The verbatim quote block does not |
| S2 wiki navigator | **Tree view**, with Carbon search above it |
| S5, S6 review | **Data table** for the queue, **Structured list** for the claim next to its source, **Tag** for status and type, **Notification** for results, errors and the "Review is local-only" note |
| S7, S8 evals | **Data table** for runs and questions, **Structured list** for the scorecard, **Tag** for pass, fail and escalated, **Notification** for a regression or a failed leak test |

### S3 graph view: proposal (Carbon has no graph component)

- **Draw it ourselves as SVG, laid out with `d3-force`** (a small layout-only library, added in S3, not now). The layout is computed once and then held still, so it is steady for screenshots and for people who turn motion off.
- **Every visual value is a Carbon token:** node fill and border by page type using the same Tag color tokens the rest of the app uses for that type (so a clause is the same color in the graph, the tree and the tables), labels in Carbon's type styles, lines in `border-subtle`, the selected node in `border-interactive`, focus in Carbon's focus token, hover and selection timing from Carbon's motion tokens.
- **Keyboard and screen reader path:** nodes are focusable and announce their title, type and link count, and a content switcher offers the same links as a Carbon data table.
- **Considered and not chosen:** `@carbon/charts-react` has diagram building blocks (cards and edges), but no layout engine, and it brings in a large charting bundle for a card-style diagram that suits a ten-step process more than a 58-page link graph.
- The final call is made in the S3 SPEC.

## 5. Fixtures, and proving stories never call the API

**Fixtures** (`lib/kb/fixtures/`, built now, then locked):

- `npm run fixtures:build` writes committed JSON from real engine output: both tenants' indexes, a handful of real pages (a superseded clause, a conflict, a flagged source), the replay answers already in `demo/responses.json`, the latest eval run per tenant, and a few sample review decisions. Like `demo:build`, it reads every file back and fails loudly if a write didn't land.
- `fixtureClient(tenant, scenario)` has exactly the same shape as the real `kbClient`. `scenario` is `ok`, `loading`, `error` or `empty`, so Phase 3 stories can show every state in the S1 to S8 table.
- **One seam:** UI code never imports `kbClient` directly. It reads a client from `KbClientProvider`, a React context in `components/providers/`. The app provides the real client and Storybook the fixture one, so stories have no path to the network. The provider lives outside `lib/kb/` on purpose: `lib/kb/` stays free of React (rule 1 in section 8).
- Fixtures are per tenant and never mixed. A test checks that no fixture file contains another tenant's canary text.

**The Storybook network-block test** (plan 7.1), `npm run test:storybook`, with `@playwright/test` 1.65.1 and Chromium as dev-only dependencies (your answer to Q3):

1. Builds Storybook to `storybook-static/`.
2. Serves that folder from a small static server the test itself starts on a random local port and stops at the end.
3. Opens every story, in both themes, in headless Chromium. Any request to a non-local host is blocked and recorded. **The test fails if anything tries `api.anthropic.com`** or any other outside host. That includes a font server.
4. Fails if the built bundle contains `api.anthropic.com`, `ANTHROPIC_API_KEY`, or any import from `engine/` or `lib/kb/server`.
5. Checks that every story's `<html>` carries the requested `data-carbon-theme`, and that no story sets its own `theme` global or `harness.theme`. This is the same check the harness makes, run before Atelier sees the stories.

## 6. Locking the protected paths

Atelier has two layers, and Canon needs both:

- `~/.claude/atelier/guardrails/lane-guard-init.sh <repo>` adds Atelier's four defaults (`/auth/**`, `/api/**`, `/payments/**`, `/lib/shared/**`) to `.claude/settings.json`. Its `/api/**` rule is anchored at the repo root, so **it does not cover `app/api/`**.
- `.claude/lane-rules.json` holds Canon's own list, enforced by Atelier's `lane-guard.sh` hook:
  ```json
  { "protected": ["engine/", "app/api/", "lib/kb/", "auth/", "raw/"] }
  ```

Order matters, because `lib/kb/fixtures/` gets built in this PR: fixtures first, locks last, in the final commit. `.claude/settings.json` is committed (no secrets). `CLAUDE.md`'s protected paths section gets a pointer to `lane-rules.json`. After the lock, regenerating fixtures means a plain Claude Code session with your OK, same as any engine change.

## 7. Checks, exit check and release

- Before the PR: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build`, plus `npm run build-storybook` and `npm run test:storybook`.
- Phase 2 adds no model calls, so the cost table doesn't change and nothing live runs.
- **The exit check needs you:** run `cc` and confirm the app loads and responds to clicks through the tunnel, then run Storybook and look at the shell in both themes. I don't start servers or tunnels.
- Changelog entries go under `[Unreleased]` as the work lands. On your go it becomes 0.3.0, "the app shell", with a README note for someone who has never opened a terminal.

## 8. Mobile: on the roadmap, not in v1

- v1 is a responsive web app. Atelier's harness already shoots every screen at phone width (375).
- A native iOS and Android app goes on the roadmap after 1.0, designed from the Carbon Native Mobile kit. **Nothing mobile is built now.**
- Two rules keep it possible, each with a test in Phase 2:
  1. **The engine, the API routes and the `lib/kb` client stay independent of the web app, with nothing that assumes a browser.** Test: no file in `engine/`, `app/api/` or `lib/kb/` imports React, Carbon, or anything from `components/` or the app's pages, and none uses `window`, `document` or browser storage. The `lib/kb` client already takes its server address and its `fetch` as inputs, so a phone app could use it as is.
  2. **The theme maps to Carbon's shared foundation tokens** (color, type and spacing from the IBM Design Language), **not web-only values.** Test: check 4 of the drift test (token names only in the theme file).
- One gap to know about, not solved now: sign-in today keeps the session in a browser cookie. A native app will need its own sign-in path to the same API. Nothing in Phase 2 makes that harder.

## Assumptions

- **A1** One PR for all of Phase 2, with fixtures and the lock as separate commits. If the diff passes about 800 lines (not counting the lockfile, fixture JSON and the Figma snapshot), I split it into "theme, shell and Storybook" and "fixtures, network test and lock".
- **A2** Light is White and dark is Gray 100, as proposed in section 2.
- **A3** The header follows the page theme. No dark header on the light theme.
- **A4** The tenant switcher sits in the UI shell's right panel, and the current tenant's name is always visible in the header.
- **A5** The drift test covers the two themes we ship (White, Gray 100), Spacing and the color palette. The Tag, Charts and other groups are in the snapshot but are only checked once the theme file uses them.
- **A6** `d3-force` for the graph is a proposal for the S3 SPEC. No graph code or package lands in Phase 2.
- **A7** The network test runs its own throwaway static server inside the test. I read your "never start servers" rule as covering dev servers and tunnels.
- **A8** Plex Sans and Plex Mono only. Plex Serif is left out until a design needs it.

## Settled since the first draft

- Q1: sign-in waits for the first section with real company content.
- Q2: navigation is Carbon's UI shell.
- Q3: yes to Playwright and Chromium, dev-only, for the network-block test.

## Open questions

- **Q4** Is White and Gray 100 the pair you want (A2)?
- **Q5** Tenant switcher in the right panel (A4), or a dropdown in the header itself? The right panel is Carbon's own pattern for switching context. A header dropdown is one click shorter.
