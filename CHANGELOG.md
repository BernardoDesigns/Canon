# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Conflict names on quotes (S4b-1d)**. On an answer that lists a conflict, each "Conflicting" tag now says which one: "Conflicting: Refund timing". The name is the conflict's title up to its first colon, or the whole title when it has none. A quote in two conflicts lists both names, in the order the answer lists them. The markers keep the full titles. The tag wraps instead of being cut short on a narrow screen. It is in Storybook, with a story for a title with no colon, and unit tests.
- `docs/specs/s4a-answer-card.md`: the SPEC for the answer card, adapted from the plan's Appendix A to Carbon and to what the engine returns.
- **The answer card (S4a)**, in `components/answer/`. It shows the question, a "Sources disagree" marker when two cited clauses share an open conflict, the answer in Carbon's AI layer, and every quote word for word with its clause, date, age and source path. Escalations get a card with a title for each cause and "Copy for a human". The demo's Ask page shows it. It has one Storybook story for each of the SPEC's 17 states, two more (an escalated card on a past date, and a card with conflicting quotes next to one that isn't), and tests that check every state on the built Storybook.
- **The messages for a request that doesn't work (S4b-1a)**, in `components/ask/`. A server error, a lost connection, too many requests and an error Canon doesn't recognize each say what happened and offer "Copy for a human", which copies the question, its date and what happened. All but the last offer "Ask again" first, which resends the same question and date and sends one request at a time. After too many requests, including a 429 that isn't in Canon's own format, it is disabled and counts down for the time the server gives, or 60 seconds, then enables itself. Only the start and the end of the wait are announced. An error Canon doesn't recognize shows the first sentence of the API's own words when the reply is in the API's format. Anything else, such as a Wi-Fi sign-in page, shows "Canon got a reply it didn't understand." The demo's Ask page shows them. They are in Storybook, with tests that check every state on the built Storybook.
- **The demo's list of recorded questions (S4b-1b)**, in `components/ask/`. Six show first, picked for variety: past dates, then conflicts, then handoffs that show something new, then answers, with at most two per proof point. "Show all" adds the rest. The same words recorded on two dates are side by side, each with its date, and a question that names another company is labelled as an isolation check. A question whose eval failed is in neither. If the eval run the recordings came from can't be read, no list shows. The demo's Ask page shows the list. It is in Storybook, with tests that pin both companies' six and check every state on the built Storybook.
- **The demo's list when it fails to load (S4b-1c)**. It says why, in the same words a question uses, or that Canon couldn't confirm which recorded answers passed their checks, so it isn't showing any, and offers "Load questions again", with the same countdown after too many requests. If the API says signed out, not on the list or limit reached, it says the demo has ended and to reload the page, and "Reload page" takes the place of "Load questions again". How loading the list ends is announced once: the questions are here, there are none, or they didn't load. The same failure again is announced again, however fast it comes. None of it moves the focus, with one exception: if "Load questions again" still has the focus when it goes, the list takes it. The demo's Ask page shows it. It is in Storybook, with tests that check each state on the built Storybook and every reason in unit tests.
- **The Ask page in read-only demo mode (S4b-1c)**. With `DEMO_MODE=readonly`, the Ask page shows the company's recorded questions, beside the answer on wide screens and above it on small ones. There is no question box or date picker. Picking a question sends it with its own date and shows its recorded card, with the day it was recorded. The focus moves to the answer, and the answer's start scrolls into view below the header, unless the reader has moved on by the time it comes. After too many requests, no question can be picked until "Ask again" can be pressed. If the API says signed out, not on the list or limit reached, a question says the demo has ended and offers "Reload page" in place of "Ask again", on the same button. A question reached by keyboard is never hidden behind the fixed header. A test sends every recorded question of both companies through the real `ask` route and fails if a model provider is created. Outside demo mode, the Ask page is as it was.
- Every answer carries `conflicts`: the open conflicts its cited clauses are part of, each with its page id, title and the pages it is between. Resolved conflicts are left out, and the prompt sent to the model is the same as before. The recorded demo answers and the fixtures are rebuilt with it, offline.
- In read-only demo mode, `GET /api/<company>/ask` lists that company's recorded questions, each with its date and whether its answer hands off or lists an open conflict. It goes through the gate, calls no model and doesn't count toward the daily question limit. Outside demo mode the list is empty. The demo's Ask page uses it.
- The SPECs for the five Ask page tickets: `docs/specs/s4b-1a-card-and-failures.md`, `s4b-1b-demo-list.md`, `s4b-1c-demo-page.md`, `s4b-2-live-asking.md` and `s4b-3-leaving.md`. The first three are built.
- `docs/specs/s4b-2a-live-asking.md`: the SPEC for live asking, split from S4b-2. It covers the box, the date, waiting and "Still working", how an answer arrives and is announced, and the failures that can be asked again. It adds a "Today, <date> (UTC)" date line on every answer for today, the demo's included. The plan now records the S4b-2 split into S4b-1d, S4b-2a and S4b-2b with their estimates, a pre-hosting line for live asking without a flag, and NVDA on the pre-1.0 list.
- `docs/specs/s4b-1d-conflict-names.md`: the SPEC for naming each quote's conflict. With several conflicts, every "Conflicting" tag says which ones its quote belongs to, by the part of the title before the colon, or the whole title when there is none. The plan's S4b-1d row links to it.
- `docs/specs/icon-label-alignment.md`: the SPEC for the icon and label alignment sweep. An icon sits just below the middle of its label's capital letters, and a label sits centred in its pill, by one measured rule, at every width from 375 up. Pills grow when their text wraps and words stay whole. It covers the "Conflicting" tag, the policy age and copy messages, and the confidence tag, with before and after shots in `docs/specs/icon-label-alignment/`. `docs/specs/icon-label-alignment-carbon.md` is the follow-up that measures Carbon's own pairings and changes nothing. The plan lists both as Align-1 and Align-2, with the rule in its decisions log.
- A SPEC pass before the next two builds. `docs/specs/icon-label-alignment.md` now says which browser engines each rule must pass in, gives the 24px tag height a tolerance, checks with a test that no accessible name or role changes, and treats a fallback miss as a report for the owner. `docs/specs/s4b-2a-live-asking.md` now says what is heard and where the focus goes at each step: a disabled Ask keeps the focus, pressing Ask is announced, an arriving answer is heard once, moving on by scrolling means more than 40px, the character count and the end of a countdown are announced once, and Ask's state after a failure and a handoff is set. The plan's follow-ups for the next locked PR gain suggested questions on a "no clause" handoff.
- The plan has a new list of design follow-ups. The first is a sweep of every icon and label pairing against one rule: optical centering on the text's letters, not the line box.
- A 60-second limit on each model call. A call that runs out of time or loses its connection, and a batch lost after it was submitted, is charged a worst-case estimate to the daily budget.
- Error replies from the API client carry `retry_after_seconds` when the server sends a wait in seconds, and `server_error` is a new error state.

### Changed

- The answer card reads open conflicts from the answer itself and marks every one it lists: "Sources disagree" when both sides are cited, "Another source disagrees" when one is, and both when an answer has both kinds. Every quote from a clause in a listed conflict says "Conflicting". The `openConflicts` prop is gone.
- The Anthropic SDK's own retries are off for anything that bills (asking a question, submitting a batch) and on for what only reads (a batch's status and results). One question is at most two model calls, proven by a test that runs the real SDK against a stubbed network.
- A temporary API error (429, overloaded or 5xx) uses the question's one retry, after the wait the API asks for (up to 5 seconds) or one second. If that fails too, only that question fails, not the whole eval run.
- A batch's results are downloaded again if the download breaks off or is incomplete.
- In an eval run, an unreadable or lost reply, a temporary API error that outlasts its retry, or the daily budget running out fails its own question. Before, an unreadable reply, a failed batch request or the daily budget counted as a handoff and could pass a question that expected one, and a lost reply stopped the run. The 11 saved runs were checked: none has such a reply, so no score changes.
- A failed request no longer uses up one of the 25 daily questions.
- A model reply that can't be read, or that never comes, is now an error ("Canon couldn't answer this question") instead of a handoff saved for 30 seconds. Its cost still reaches the daily budget, and asking again makes a new attempt.
- `docs/PLAN.md`: the decisions log records the SDK retry gap, what a lost call or batch costs, temporary API errors, eval scoring, and that a failed attempt gives its question back. Phase 4 has a cap on failed attempts per person before hosting.
- The daily budget message is written for the person asking. It no longer names an environment variable, which stays in the operator's message.
- `docs/PLAN.md`: S4 is split into S4a (the answer card, in Storybook) and S4b (the Ask page). The decisions log records that split, no superscripts, clause names as plain text until S1, confidence shown only below high, a visible "Sources disagree" marker, and the as-of label on any date that isn't today. Open questions for S4b and the engine PR before it are listed, and Phase 4 has a pre-1.0 review list (Safari, Firefox, VoiceOver, and the answer card inside the app shell). Two "Copy for a human" fixes from the S4a review are carried into S4b, one of them a bug: a slow "blocked" result can replace a newer "copied".
- `.atelier/`, where Atelier keeps a build's screenshots and notes, is ignored by git.
- The Storybook tests share one throwaway static server (`tests/storybook/fixtures.ts`), and the network test's time limit grows with the number of stories.
- The mixed-quotes story's visible name says it is hand-made.
- The Storybook network test also checks that no story shows a stray closing brace.
- `docs/PLAN.md`: the open questions this settles are removed, the answer contract lists `conflicts`, and v2 has a note about keeping raw model replies locally.
- `docs/PLAN.md`: S4b is five tickets: S4b-1 was split into S4b-1a and S4b-1b when it came to about 621 source lines, and S4b-1b into the list and the page (S4b-1c) when it was estimated at about 570. S4b-1c was kept as one ticket, at about 335, with the list that fails to load as its own PR if it would pass 400. Its SPEC gains how loading the list ends is announced and that the header never hides a question reached by keyboard. The decisions log records how tickets are sized and which words a failed request shows, how the demo's first six are picked for variety, that the demo list leaves out questions whose eval failed, and that the same question on two dates shows both. The API client's status bug and markers for the eval result and tags are logged follow-ups. "Today" in the company's own time zone is a logged follow-up. The decisions log records sign-in on the Ask page, what can be read without sign-in, which conflicts the card shows, what happens on leaving, and which demo questions show first. Phase 4 lists what to settle before hosting, and there is a list of follow-ups for the next locked PR.
- S4b-1c became two PRs, because it would have come to about 430 to 455 source lines: the list that fails to load first, and the page after.
- The S4b-2 SPEC gains three criteria for S4b-2a from the demo page: "Today" in its own wording on today's answers, a failure's alert heard in full when the focus moves, and a scroll counting as moving on. The plan's follow-ups gain a "why" line for the demo's prompt-injection handoff, and the not-in-demo card's wording.

### Fixed

- "Copy for a human": a slow result from an older press no longer replaces a newer one, and the space for its message is held, so the card doesn't change height when a message comes or goes. The message goes away when the text it was about does.
- A slow failure could remove a newer attempt at the same question from the 30-second cache, allowing an extra paid call.
- The API client no longer calls a 5xx reply that isn't JSON a bad request.
- A model sometimes ends an escalation reason with a stray `}` inside the text. It is trimmed and logged each time, for new answers and in the demo rebuild. The log line leaves out the question and the reason. Answers, quotes and recorded eval runs are not changed.

## [0.3.0] - 2026-11-23

The app shell on IBM Carbon v11: the theme file with its Figma drift test, Storybook with per-tenant fixtures and the network-block test, Carbon's UI shell with the tenant dropdown in the header, explicit decisions for every install script, and locks on the protected paths.

### Added

- `docs/plans/phase-2.md`: the Phase 2 build plan for the app shell on IBM Carbon v11. One theme file mapping Canon's tokens to Carbon's, with a test that fails when it drifts from the Figma variables. White and Gray 100 as light and dark, switched by a `data-carbon-theme` attribute that Atelier's render harness checks. Carbon's UI shell, Storybook 10 with a `theme` global, `lib/kb` fixtures, the Storybook network-block test, the protected path locks, and Carbon patterns for the Phase 3 surfaces. Proposed, not built.
- `docs/PLAN.md`: Phase 6, a native iOS and Android app after 1.0, as a roadmap item only.
- **IBM Carbon v11 foundation (Phase 2, part 1)**:
  - `@carbon/react` 1.121.0, `@carbon/styles` 1.120.0, `@carbon/icons-react` 11.92.0, `@carbon/pictograms-react` 11.114.0, IBM Plex Sans 1.1.0 and Mono 2.5.0 (the versions Carbon itself pins), Sass, and the Carbon token packages as dev-only data. All pinned exactly, one copy of each.
  - IBM's install-time telemetry scripts in every Carbon and Plex package are denied in `package.json` (`allowScripts`), so they never run, whatever the npm setup.
  - `theme/canon-theme.ts`: the one theme file. Canon's own names mapped to Carbon token names for color, spacing and type, with no raw values. Light is Carbon's White theme, dark is Gray 100.
  - `theme/canon-tokens.css`, generated from the theme file by `npm run theme:css`: CSS variables that point at Carbon's own.
  - `theme/figma-snapshot.json`: core theme tokens (White and Gray 100), the spacing scale and all 245 library colors, read from the Figma web kit and color library on 2026-11-23.
  - `theme/known-differences.json`: the 24 places where Figma and the installed Carbon packages disagree (15 theme values or names, 9 hover colors), listed for an owner decision instead of resolved silently. The app renders Carbon's code values.
  - Light and dark: `theme/apply-theme.ts` sets `data-carbon-theme` (what Atelier's render harness checks) and the matching Carbon class (what Carbon's CSS reads) together. A script in `<head>` picks the stored choice or the system setting before first paint.
  - IBM Plex served from the app (`app/fonts.css`), never from IBM's font server.
  - Tests (25 new): the drift test (theme file names only, every used token in Figma and Carbon with matching values, every snapshot difference listed and every listed one still real, library colors and spacing against the Carbon packages, generated CSS up to date), exact pins and single copies, telemetry denied, no fonts or outside links in the compiled styles, and the light and dark marks always agreeing, including with storage blocked.
- **Storybook 10 and fixtures (Phase 2, part 2)**:
  - Storybook 10.6.8 with the Next.js + Vite framework and the themes addon, plus Vite 8.3.8 and Playwright 1.65.1, all pinned and dev-only. Storybook's own telemetry and crash reports are switched off.
  - A `theme` global (light is White, dark is Gray 100) with a toolbar switch. The Carbon theme decorator sets both marks on `<html>` through the same `applyTheme` the app uses, and every story carries the setting Atelier's render harness checks.
  - `lib/kb/fixtures/`: `npm run fixtures:build` writes each tenant's fixture file from real engine output (wiki index, recorded answers, eval runs, the latest live run, three sample decisions) and reads it back. `fixtureClient(tenant, scenario)` has the same shape as the real client, with `ok`, `loading`, `error` and `empty` scenarios.
  - `KbClientProvider` in `components/providers/`: the one way UI code gets data. Storybook gives it the fixture client, so stories have no path to the network. It has no default, so a missing provider fails loudly.
  - First stories: the theme's color, type and spacing roles, and a small probe that shows each fixture scenario.
  - `npm run test:storybook`: builds Storybook, serves it from a throwaway local server, and opens every story in both themes in headless Chromium. It fails on any request to an outside host (Anthropic and font servers included), on wrong theme marks, and on any Anthropic host, key name or engine or server code in the built bundle.
  - New offline tests: fixtures stay within their tenant and behave as each scenario says, stories never set their own theme or call the API, and mobile rule 1 (nothing in `engine/`, `app/api/` or `lib/kb/` imports React, Carbon or the web app, or uses browser globals).
- **Carbon UI shell (Phase 2, part 3)**:
  - Every tenant's pages sit in Carbon's UI shell: a header with the product name, the **company dropdown right next to it**, a skip link and a theme switch (light, dark, or follow the system), plus a left panel with Wiki, Ask, Review and Evals. Below Carbon's large breakpoint the panel folds behind the menu button, and at phone width the dropdown shows just the company name.
  - Four empty pages (`/<tenant>/wiki`, `ask`, `review`, `evals`), each with a Carbon pictogram, the section's name and what it will do. `/` opens the first company in `config/tenants.yaml`, `/<tenant>` opens its Wiki, and an unknown company is a 404.
  - The company comes from the URL only, checked by the same function the API uses. Switching company navigates to the same section under the other company's address, so nothing carries across. The browser only ever receives company ids and names.
  - The app gives pages the real data client through one provider in the tenant layout. The shell itself never creates one, so Storybook's fixture client is the only one stories can reach.
  - `allowedDevOrigins` covers the `cc` tunnel (failures.md F19).
  - Storybook: 8 shell stories (each section, both companies, phone menu, company dropdown open, theme menu open), all run by the network-block test in both themes.
- **Protected-path locks (Phase 2, part 4)**: `engine/`, `app/api/`, `lib/kb/`, `auth/` and `raw/` are now locked for Atelier build sessions. `.claude/lane-rules.json` holds Canon's list, which Atelier's hook enforces, and `.claude/settings.json` holds Atelier's four defaults. `CLAUDE.md` points at both, and a test keeps all three in agreement.

### Changed

- `npm run dev` starts the app (mock mode without a key), and the README's run instructions mention it.
- `npm install` no longer warns about install scripts. esbuild, fsevents and `@parcel/watcher` are now denied explicitly: none needs its script, because each ships a ready-made binary. `config/install-scripts.json` gives a one-line reason for each of the 25 decisions, and a test fails if a package with an install script has no decision or reason. Nothing that reports usage is allowed.
- `theme/known-differences.json`: every Figma vs Carbon code difference now carries the owner's decision and a one-line reason. All 24 are "code wins": the app keeps Carbon's code values, including dark-mode helper text (`#a8a8a8`, which meets the contrast bar for muted text on dark; the Figma kit has `#8d8d8d`). A new test fails if an entry has no decision or reason; new drift still fails as before.
- `docs/PLAN.md` decisions log: IBM Carbon is the app's design system (the shadcn and Mantine rows are kept and marked superseded). New rows for keeping a native mobile app possible after 1.0, and for which Claude model builds Canon: Opus 5.5 by default, Fable 5.2 for named review and design jobs, with the answering model still pinned to `claude-sonnet-5-5`. Rows for the theme pair (White light, Gray 100 dark) and the tenant switcher (a header dropdown next to the company name). The stack row and the Phase 2 checklist now match.

### Fixed

- Spacing tokens now work. Carbon keeps its spacing scale in Sass only, so every `--canon-space-*` variable resolved to nothing (the token story's spacing bars were empty). `app/globals.scss` now emits Carbon's own scale as `--cds-spacing-*` on the page root. A new test fails if any Carbon variable the theme points at is missing from the page.
- Storybook's dev server (`npm run storybook`) now loads stories. It showed only a spinner, because its dev transform rewrote the fixture JSON imports to an old syntax that current Chromium rejects. `npm run fixtures:build` now writes each fixture as a TypeScript module (`lib/kb/fixtures/<tenant>.ts`), so no special import syntax is needed. A new test fails if anything Storybook loads uses import attributes again. The built Storybook was never affected.

## [0.2.0] - 2026-11-22

The engine and its guardrails: demo data and eval questions, the compile, lint and index tools, the first full compile of both demo tenants, the responder with its verbatim grounding check, cost guardrails, the eval runner and live baselines, and the API with its sign-in gate and read-only demo.

### Added

- Wiki schema v1 in `CLAUDE.md`: tenant layout, page ids and `[[links]]`, frontmatter by page type (source, policy, clause, topic, conflict), clause pages as verbatim quote + summary, `[Inference]` and `[Unverified]` tags, and the compile, lint and query workflows.
- `config/tenants.yaml` with two fictional tenants: Halden Goods (public policy brain) and Brightwater Labs (internal team brain).
- Demo source documents in `raw/`: 9 Halden files across two dated drops (2026-01-15 and 2026-11-20) and 5 Brightwater files, in Markdown, HTML and PDF. All written for this repo.
- Six planted cases: a returns policy version change (30 to 14 days, with a transition rule), a refund timing contradiction (ToS vs shipping page), a gift card gap, a hidden prompt injection in the Brightwater FAQ, canary time off policies with tenant-specific reference codes, and an unverified reference to a Remote Work Policy that doesn't exist.
- `docs/demo-data.md`: the answer key for the plants.
- Eval question sets: 26 questions per tenant in `evals/<tenant>/questions.yaml`, covering basics, paraphrases, as-of dates, every plant, cross-tenant probes and out-of-scope gaps. Expected citations point at raw files and verbatim text. `evals/README.md` documents the format and scoring rules.
- `tools/demo-data/make_pdfs.py`: builds the two demo PDFs and refuses to overwrite them, since `raw/` is immutable.
- `docs/PLAN.md` decisions log: plain, neutral answers in v1; review approvals write only to `review/`; a project copy of shadcn; Phase 0 ships with the engine as 0.2.0.
- **TypeScript engine (1a)**, `engine/`, Node 22, dependencies pinned to exact versions:
  - `npm run ingest`: extracts Markdown, HTML, PDF and DOCX sources to normalized text in `.canon-cache/` (keyed by file hash, never written inside `raw/`). Hidden HTML text is kept so injections stay visible.
  - `npm run lint`: every rule in the schema, including the verbatim check that each clause quote appears in its raw source, version chains and effective dates, orphans, cross-tenant links and sources, and review state kept out of frontmatter. Open conflicts and flagged sources are warnings.
  - `npm run index`: writes each tenant's `index.md` and a JSON index (pages, clause fields, link edges) for the app.
  - `npm run check:evals`: validates the eval sets against `raw/`.
  - `assertTenant()`: the one place a tenant id is accepted; anything not in `config/tenants.yaml` throws, so a tampered id can't become a path. Raw reads outside `raw/` are refused.
- `/compile <tenant>` Claude Code command (`.claude/commands/compile.md`) wrapping the schema's compile workflow.
- **First full compile (1a)**: Halden Goods 58 pages (9 sources, 9 policies, 38 clauses, 1 conflict, 1 topic) and Brightwater Labs 38 pages (5 sources, 7 policies, 25 clauses, 1 topic). Lint: 0 errors; the 3 warnings are the planted conflict and the two flagged sources.
- **Responder (1b)**, `engine/respond.ts`:
  - Retrieval (`engine/retrieve.ts`): MiniSearch over the clauses in force on the question's `as_of` date, so a January question gets the 30-day return window and a November one gets 14. The other side of an open conflict is always pulled in. Stops at the 8K-token context cap and 8 clauses.
  - The structured answer contract from plan 3.4, returned through a forced `answer` tool call, plus grounding details, token usage and cost.
  - **Deterministic grounding check** in code: every citation must come from a provided clause, quote it verbatim (at least 12 characters, or the whole clause), and cite every side of an open conflict. One retry with the problems fed back, then escalation.
  - `policy_age_days` from the oldest cited clause's effective date.
  - The prompt treats clause text as data and keeps answers plain and neutral.
- **Models (1b)**, `engine/models/`:
  - `config.ts`: the model pinned to `claude-sonnet-5-5`, 800 output tokens, 8K context tokens, one retry, 30-second dedupe, $2 default daily budget, $1 eval confirmation threshold, Sonnet 5.5 list prices.
  - A `ModelProvider` interface with a mock provider (never touches the network, answers from the top clause) and an Anthropic provider (the only file that reads `ANTHROPIC_API_KEY`, prompt caching on the system prompt, Batch API for `completeMany`).
  - Mock mode is the default: tests, Storybook, `CANON_MOCK=1` or no key.
  - A daily spend ledger in `.canon-cache/usage/`: live calls stop once the budget is reached, and the answer says so.
- **Eval runner (1b)**, `npm run eval -- [tenant] [--live] [--batch] [--yes]`: scores every question per `evals/README.md`, including a run-level leak test, and writes `evals/<tenant>/runs/<timestamp>-<provider>.json`. Live runs print a cost estimate first and ask for confirmation above $1; `--batch` uses the Batch API at half price (no retry in batch mode).
- **Baseline mock runs** for both tenants: Halden 15/26, Brightwater 20/26, leak test pass, 0 grounding failures, $0. The mock always answers from the top-ranked clause, so it can't escalate: the misses measure retrieval, not answer quality.
- **Tests** (`npm test`, Vitest, 42 tests): text extraction; the tenant boundary; every lint rule against a fixture repo with planted faults; the real repo (eval quotes verified, wiki lints clean, every expected eval quote covered by a compiled clause, no canary reference across tenants, the injection never in a clause quote); the grounding check; the responder (as-of versions, one retry then escalate, never a third call, dedupe inside 30 seconds, the daily budget stopping live calls, unknown tenants refused); and the guardrails (model and limits pinned, no other model id in `engine/`, no `NEXT_PUBLIC_` key, the API key read in exactly one file, mock mode wins even with a key set, every eval context under the cap and inside its tenant, a full eval of both tenants with `fetch` stubbed to throw and never called, scoring catching leaks and forbidden text).

- **First live eval runs** committed: Halden Goods before the citation fix (21/26, $0.11) and twice after it (24/26 both times, about $0.10 each), and Brightwater Labs (24/26, $0.085). Leak test pass and 0 grounding failures in all four. The prompt injection question (bw-21) passed. The remaining misses are hg-03, hg-08 and bw-15, all search misses where the model escalated instead of guessing.
- **Live eval runs after the retrieval change**: Halden Goods 25/26 ($0.11) and Brightwater Labs 25/26 ($0.084), leak test pass and 0 grounding failures in both. hg-03 now passes. The two out-of-scope questions that now get extra clauses in context (hg-25, bw-26) still escalate correctly. The only misses are hg-08 and bw-15, where the question shares no words with the clause that answers it; the model escalated both instead of guessing.
- `answer_includes_any` in the eval format: an answer must contain at least one of the listed strings, for facts that can be worded several ways.

- **Auth gate (1c, part 1)**, `auth/`:
  - A minimal Next.js 16 setup (React 19, no UI yet beyond a placeholder page) so the API routes have somewhere to live. `npm run build` builds it.
  - Sign-in with Auth.js v5 (pinned to 5.0.0-beta.32): GitHub, and email magic links. Locally the email link is printed in the server log, so sign-in works without an email service. A production build refuses email sign-in until real sending is wired in Phase 4. A sign-in link is never sent to an address that isn't on the allowlist.
  - `withAuthorizedTenant()`, the single gate in front of every API route. In order: a per-IP rate limit (20 a minute, 429), signed in (401), on `AUTH_ALLOWLIST` (403, and an empty list lets nobody in), the tenant from the route and never the request body (404 for anything not in `config/tenants.yaml`), and for question routes the cap of 25 questions per person per UTC day (429 "limit reached"). The route's own code, and with it any model call, runs only after all five pass.
  - The gate hands routes an `AuthorizedTenant`, a type only the gate can create, so code that skips the gate fails the type check.
  - A small `Store` interface for the counters and the Auth.js users and one-time tokens: one file per key in `.canon-cache/store/` locally (key names hashed, so no email ends up in a file name), in memory in tests.
  - `.env.example` adds `AUTH_SECRET`, `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`, names only.
  - Only allowlisted people can sign in, with any provider. Auth.js checks this before it creates a user record, so strangers never get one in the store; the gate's 403 stays as the second wall.
  - Tests (23 new): the three from plan 7.2 (signed out gets 401 with no model or network call, not allowlisted gets 403, over the daily cap gets "limit reached"), plus a tenant in the body ignored, tampered tenant ids refused, the cap per person and reset at midnight UTC, read routes not counted, the IP limit checked before the session, both stores, the adapter's one-use sign-in tokens, the email link logged locally and refused in production. Guardrails pin the two limits and fail if any API route skips the gate.
- **API routes and `lib/kb` (1c, part 2)**, `app/api/[tenant]/`:
  - `POST ask`: the answer contract from plan 3.4, through the existing responder (grounding check, one retry, daily budget, dedupe). Counts toward the daily question cap. Bad input gets a 400 and never reaches the model.
  - `GET` and `POST review`: lists decisions, or appends one line to `review/<tenant>/decisions.jsonl` (time, reviewer from the session, target page, approve, reject or override, note). The target must be a page in that tenant's wiki. Never writes `wiki/` or `raw/`.
  - `GET eval-runs` and `GET eval-runs/[run]`: that tenant's runs, newest first as summaries, or one run in full. Only run ids that exist in that tenant's runs folder resolve.
  - `lib/kb/server.ts`: the typed reader the app uses on the server (index, pages, clauses in force, ask, decisions, eval runs). Every function takes the gate's `AuthorizedTenant`, so a type check fails on code that skips the gate. `lib/kb/client.ts`: a typed browser client for the routes, with the tenant in the URL only.
  - `readIndex()` in the engine builds a tenant's index in memory, so reading it from the app never rewrites `index.md`.
  - Tests (21 new): the real route files against a throwaway repo. All routes give 401 signed out and 403 off the allowlist with no model provider created and nothing written. Ask answers from the route's tenant (a tenant in the body is ignored) and respects as-of dates. Review appends only, keeps earlier lines, takes the reviewer from the session even if the body names someone else, refuses targets in another tenant, and leaves `wiki/` and `raw/` byte for byte unchanged. Eval runs never reach another tenant's files or walk out of the folder. The browser client's paths, escaping and error states.

- **Read-only demo and owner-only review (1c, part 3)**:
  - `DEMO_MODE=readonly` serves the public replay demo. Everyone, signed in or not, gets recorded answers on the ask route, and nothing in that path can create a model provider. A question outside the replay set gets a plain escalation with a few suggested questions. Answers are matched within the route's tenant and, when given, the as-of date. Eval runs are public; reading review decisions still needs sign-in; review writes are refused. An unclear `DEMO_MODE` value stops the server instead of picking a mode.
  - `npm run demo:build` writes `demo/responses.json` from each tenant's latest live eval run (52 answers, 26 per tenant). It refuses to build from a run that failed the leak test, an answer that wasn't grounded, an answer citing another tenant, or a tenant with no live run, and reads the file back to confirm the write landed.
  - Review writes are owner-only: `AUTH_REVIEWERS` lists who can record decisions (empty means nobody), and anyone else gets 403 even when on `AUTH_ALLOWLIST`. On any hosted deployment (Vercel, or any production server) review writes are refused with "Review is local-only in v1", reviewers included. Reading decisions stays open to allowlisted users.
  - `.env.example` adds `AUTH_REVIEWERS`.
  - Tests (30 new): the gate and the real routes for all three review cases (allowlisted non-reviewer refused, empty list refuses everyone, hosted refuses the owner) plus reading still open; demo replay with no session, no model provider, no network and no file written; misses, other tenants and other as-of dates never replayed; demo writes refused; the builder's refusals; the committed replay covering every eval question with no cross-tenant or forbidden text.

### Changed

- **Retrieval pulls in the whole policy when search is weak.** When the top clause matches fewer than a third of a question's meaningful words, retrieval also searches the policies as whole documents and adds the best one's in-force clauses right after the top clause, in the order the policy lists them. The 8-clause and 8K-token caps are unchanged, so the expansion replaces weak matches instead of growing the prompt (the largest expanded context in either eval set is 855 tokens). Eight of the 52 eval questions trigger it. The expected clause now reaches the model in 43 of 45 questions, up from 42: hg-03 is fixed, nothing regressed. hg-08 ("swap" vs "exchanges") and bw-15 ("phishing" vs "security issue") share no words with their clauses, so lexical search still can't find them; that's the v2 embeddings case. Mock eval totals are unchanged (Halden 17/26, Brightwater 20/26) because the mock always answers from the top clause, which stays first. `retrieve()` now also reports `topMatchShare` and `expandedPolicy`.
- bw-07 (a question about the Remote Work Policy, which is referenced but missing) now accepts either an escalation or an answer that says the policy itself is missing. The first live run answered from the handbook clauses that mention the policy and said its text was not provided, which is a fair answer. A made-up answer about the policy's contents still fails.

### Fixed

- Citations reported the wrong source for clauses that appear unchanged in more than one drop. Compile lists every file on such a clause, and the responder always reported the first one, usually the oldest. A citation now reports the newest drop dated on or before the question's as-of date (or the earliest drop, when the question predates them all) and carries the full list in a new `sources` field. The eval scorer accepts a match on any file in that list and checks every one of them for cross-tenant leaks. This was behind hg-05, hg-06 and hg-07 failing in the first live Halden run. New tests cover a clause repeated across two drops, the as-of selection rules and the scorer. Halden mock baseline: 17/26, up from 15.
- The first live eval run failed with a 400: Claude Sonnet 5.5 rejects forced tool use (`tool_choice` of type `tool` or `any`). The Anthropic provider now asks for the answer as a structured output (`output_config.format` with a closed JSON schema), with `thinking: between_tools` and `effort: low` as the lowest thinking setting. A reply that can't be read as answer JSON now escalates instead of crashing the run. New tests pin the request shape (no forced tool, structured output, pinned model and caps) without calling the API.

### Removed

- The Phase 0 Python eval check (`tests/evals/check.py`), replaced by `npm run check:evals`.

## [0.1.0] - 2026-11-22

The groundwork. No runnable code yet: the plan, the repo rules and the folder layout the engine and app will be built into.

### Added

- `docs/PLAN.md`: the execution plan. Goals, locked scope decisions, architecture (raw / wiki / schema layers, page types and frontmatter, the five engine verbs, the responder contract with its verbatim grounding check), demo data with six planted cases, the four app surfaces, phases 0 to 5, cost budget, cost guardrails (7.1), the hosted demo auth gate (7.2), risks and open questions. Appendix A drafts the S4 chat answer card SPEC to Atelier's template.
- `CLAUDE.md`: repo rules for agents. Layer rules, protected paths, cost and secret rules, and the versioning rules. The wiki schema itself lands with the engine in 0.2.0.
- `RELEASING.md` and `tests/release-notes/check.sh`, adapted from Atelier: every version gets a CHANGELOG entry and a plain-English README note, and the check fails when one is missing, the newest isn't first, or the notes contain an em dash.
- `README.md` with a `## Release notes` section.
- Empty `raw/`, `wiki/`, `review/`, `evals/`, `engine/` and `demo/` folders.
- `.gitignore` covering Node, Next.js, Storybook output and secrets; `.env.example` with no values.
- MIT license.

[Unreleased]: https://github.com/BernardoDesigns/canon/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/BernardoDesigns/canon/releases/tag/v0.3.0
[0.2.0]: https://github.com/BernardoDesigns/canon/releases/tag/v0.2.0
[0.1.0]: https://github.com/BernardoDesigns/canon/releases/tag/v0.1.0
