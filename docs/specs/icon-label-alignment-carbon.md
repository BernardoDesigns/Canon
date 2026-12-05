# SPEC: Icon and label alignment, Carbon's pairings (report only)

Split from [icon-label-alignment.md](icon-label-alignment.md) on 2026-12-05, before that SPEC was built. Picked up after S4b-2a. Written from the same interview; re-estimate and re-confirm it when it starts, against the shared rule as it shipped.

## Goal

Measure Carbon's own icon and label pairings in Canon against the shared alignment rule, and report the numbers, so the owner can decide one by one whether any is visibly off enough to override. Nothing is changed by default. Why: the same as the parent SPEC, a demo visitor judging the product sees every pairing, not only Canon's own.

The pairings: 4, the "Copy for a human" button (`components/answer/CopyForHuman.tsx`); 5, the side nav links, including the selected one (`components/shell/AppShell.tsx`); 6, the three `InlineNotification`s: the Sources disagree marker, the demo list error and the failed request (`components/answer/AnswerCard.tsx`, `components/ask/DemoList.tsx`, `components/ask/FailedRequest.tsx`); 7, `InlineLoading` in the demo list (`components/ask/DemoList.tsx`); 8, the AI label with its text label (`components/answer/AnswerExplanation.tsx`).

No Core task line: nothing here is a task a person does.

## User and core tension

As in the parent SPEC: a support lead and a demo visitor, and optical rightness against system fidelity. Here system fidelity wins by default: Carbon's pairings are measured, not changed, unless the owner decides a case.

## Acceptance criteria

- [ ] 1. The parent SPEC's check measures pairings 4 to 8 by the same two rules (icon rule; container rule where the pairing has a visible edge), in light and dark, at `deviceScaleFactor: 2`, with Plex loaded, and records both offsets without failing.
- [ ] 2. The PR lists every offset in a table: pairing, state, theme, width, icon rule offset, container rule offset (or "no visible edge").
- [ ] 3. The check saves a 2x shot of each pairing, and the critique names them.
- [ ] 4. No Carbon override ships without the owner's call, made one by one from the table.
- [ ] 5. The spinner (pairing 7) is measured at the centre of its circle, its rotation centre, not by its arc's ink centroid, so the reading doesn't depend on the frame. Its 2x shot is taken with animations paused, and the table says so.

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

The card stories in `stories/answer/AnswerCard.stories.tsx`, the demo list and failed request stories in `stories/ask/`, and the shell stories in `stories/shell/`, as they are on `main` when this starts.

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
- G9 PR hygiene. Exception: no feature flag. Nothing visible changes.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Size: about 75 source lines with tests (stories that reach the pairings no current story shows, about 35; the spec's extra pairings, about 35; the spinner's centre, about 5), re-estimated when it starts.

## Open questions

- Which of pairings 4 to 8, if any, get a Carbon override, decided one by one from the PR's table. Owner: Bernardo.
