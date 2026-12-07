# SPEC: Icon and label alignment, Carbon's pairings (report only)

Split from [icon-label-alignment.md](icon-label-alignment.md) on 2026-12-05, before that SPEC was built. Picked up after S4b-2a. Written from the same interview; re-estimate and re-confirm it when it starts, against the shared rule as it shipped.

## Goal

Measure Carbon's own icon and label pairings in Canon against the shared alignment rule, and report the numbers, so the owner can decide one by one whether any is visibly off enough to override. Nothing is changed by default. Why: the same as the parent SPEC, a demo visitor judging the product sees every pairing, not only Canon's own.

The pairings: 4, the "Copy for a human" button, on the failed request and on the live page (`components/answer/CopyForHuman.tsx`, `components/ask/LiveAsk.tsx`); 5, the side nav links, including the selected one (`components/shell/AppShell.tsx`); 6, the three `InlineNotification`s: the Sources disagree marker, the demo list error and the failed request (`components/answer/AnswerCard.tsx`, `components/ask/DemoList.tsx`, `components/ask/FailedRequest.tsx`); 7, the three `InlineLoading`s: the demo list, "Loading the recorded answer" in demo mode, and "Asking" and "Still working" on the live page (`components/ask/DemoList.tsx`, `components/ask/DemoAsk.tsx`, `components/ask/LiveAsk.tsx`); 8, the AI label with its text label (`components/answer/AnswerExplanation.tsx`).

Core task: none, visual-only
Proof: the 2x shot of each pairing in `.atelier/alignment-shots/` and the offsets table that `npm run test:storybook -- icon-label-alignment` records

## User and core tension

As in the parent SPEC: a support lead and a demo visitor, and optical rightness against system fidelity. Here system fidelity wins by default: Carbon's pairings are measured, not changed, unless the owner decides a case.

## Acceptance criteria

- [ ] 1. The parent SPEC's check measures pairings 4 to 8 by the same two rules (icon rule; container rule where the pairing has a visible edge), in light and dark, at `deviceScaleFactor: 2`, with Plex loaded, and records both offsets without failing.
- [ ] 2. The PR lists every offset in a table: pairing, state, theme, width, icon rule offset, container rule offset (or "no visible edge").
- [ ] 3. The check saves a 2x shot of each pairing, and the critique names them.
- [ ] 4. No Carbon override ships without the owner's call, made one by one from the table.
- [ ] 5. The spinner (pairing 7) is measured at the centre of its circle, its rotation centre, not by its arc's ink centroid, so the reading doesn't depend on the frame. Its 2x shot is taken with animations paused, and the table says so.
- [ ] 6. The owner's one override, decided from the table on 2026-12-07: when the "Still working" label on the live page wraps (375), its spinner is pinned to the first line of the label, not centred on the whole block. Nothing else changes: when the label fits on one line the spinner stays where Carbon puts it, and the row keeps Carbon's height. The check measures "Still working" against Carbon's one-line reading, the "Asking" row at the same width and in the same engine and theme: at 375 its icon rule offset is within 0.5px of "Asking", and at 1280 it equals "Asking". A 2x shot at 375 before and after, in light and dark, is saved with the SPEC.

## States to cover

- default
- side nav
- error
- loading
- AI label

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

The card stories in `stories/answer/AnswerCard.stories.tsx`, the demo list, demo page, failed request and live page stories in `stories/ask/` (`stories/ask/LivePage.stories.tsx` for the live page's Copy button and its two loading lines), and the shell stories in `stories/shell/`, as they are on `main` when this starts.

## Out of scope and protected paths

Out of scope:

- Any change to Carbon's pairings, unless the owner decides one from the table.
- Everything the parent SPEC already covers.

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- Canon's locks, from `.claude/lane-rules.json`: `engine/`, `app/api/`, `lib/kb/`, `raw/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene. Exception: no feature flag. The one visible change is the owner's spinner override, which only moves an icon to its label's first line.
- G9: about 35 source lines (25 x 1.4). Stop and ask past 350.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

The size line, re-estimated on 2026-12-07 by the Size section of `~/.claude/atelier/disciplines/spec-writing.md`: stories and `*.spec.ts` files are not counted, so only `tests/storybook/alignment.ts` is. Its pieces: the spinner's centre, about 5; measuring the nav links and notifications by the existing rules, about 15; the three pairings S4b-2a added, about 5. Raw 25, times the default factor 1.4. The total with stories and tests, reported beside it, was about 75 before the extra pairings.

## Open questions

- Decided 2026-12-07 by the owner, one by one from the table: keep Carbon as it is for pairings 4, 5, 6, 7 (one-line) and 8. Override one: the "Still working" spinner at 375, pinned to the first line of its label when the label wraps (criterion 6).
- Confirmed 2026-12-07 by the owner: at 375 the notifications have no one-line container reading, because the box holds three lines, so their container number comes from 1280. Pairing 8, the AI label, is measured by the container rule only, because its text label is an aria-label, not visible text.
