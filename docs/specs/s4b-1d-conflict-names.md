# SPEC: S4b-1d conflict names on quotes

## Goal

When an answer lists more than one conflict, a reader can tell which conflict each "Conflicting" quote belongs to, so they know what to check without guessing. This is finding 1 of #30, required before live asking (S4b-2a).

Core task: A customer says the return window seems different in two places. Find which sources disagree about it, so you know which ones to check.
Core task done when: the walker names quotes 1 and 2 as the return-window sources, including the one that's also in the refund-timing conflict.

## User and core tension

A support lead scanning an answer before passing it on. Traceability against noise: every quote has to say which conflict it is in, but long titles repeated on every quote would bury the quotes. Traceability wins, in the fewest words: each tag names its conflict by a short name, and the full title stays in the marker.

## Acceptance criteria

- [ ] Every quote from a clause in a listed conflict carries a tag that reads "Conflicting: " followed by the short name of each conflict it belongs to.
- [ ] The short name is the conflict title up to its first colon, trimmed, in the title's own case. A title with no colon gives the whole title.
- [ ] A quote in two or more conflicts lists every short name, separated by commas, in the order the answer lists the conflicts.
- [ ] With one conflict the tag still names it: the recorded refund question reads "Conflicting: Refund timing" on both its quotes, in Storybook and on the demo page.
- [ ] The markers keep the full conflict titles, unchanged.
- [ ] Quotes from clauses in no listed conflict carry no tag. Neither side is styled, sized or worded as the winner, and quotes stay in the engine's order.
- [ ] In the hand-made several-conflicts story, quote 1 reads "Conflicting: Refund timing, Return window", quote 2 "Conflicting: Return window" and quote 3 "Conflicting: Refund timing".
- [ ] A title with no colon is covered by a unit test that gets the whole title back.
- [ ] Tag text is never cut short or ellipsized at 375, 768 or 1280.

## States to cover

- default
- empty
- several conflicts
- quote in two conflicts
- title with no colon
- longest string
- one item
- many items

## Data to cover

- Longest realistic string: a conflict title. The real data's longest is 41 characters ("Refund timing: 10 business days vs 5 days"). The hand-made no-colon story uses 61 ("Refund timing differs between the terms and the shipping page"), which makes a 74-character tag.
- Missing optional fields: none. `OpenConflict` requires `id`, `title` and `between`.
- Counts: 0, 1 and many conflicts on one answer, where many means 2, with one quote in both. The real data never has more than 1.
- Fixture source: the recorded refund answer in `lib/kb/fixtures/halden-goods.ts` (read only), and hand-made conflicts in `stories/answer/AnswerCard.stories.tsx`, labelled as made up:
  - "Return window: refund vs exchange", between `halden-goods/clauses/returns-window@v2`, `halden-goods/clauses/exchanges@v1` and `halden-goods/clauses/refund-timing-terms@v1`, so quote 1 of the several-conflicts story sits in both conflicts.
  - The no-colon story: the recorded refund answer with its conflict title replaced by "Refund timing differs between the terms and the shipping page".

## Motion to cover

none, no motion

## Visual baseline

The S4b-1a renders (`.atelier/renders/s4b-1a/`, local) and the demo page stories (`stories/ask/DemoPage.stories.tsx`).

## Out of scope and protected paths

Out of scope:

- The markers' wording, grouping and order
- The engine's conflict list and the wiki
- Live asking (S4b-2a)
- Finding 11 of #30 (conflict markers keyed by their words) and the phone button stack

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
- G9 PR hygiene. Exception: no feature flag. The card is already live through the #36 demo page, so this changes something that's already shipped, not a new surface.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also on the final commit: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build`, `npm run test:storybook`. Then an owner demo-mode check of Halden's refund-timing question in the real app.

Size: about 60 source lines with tests. Stop and ask past 150.

Build notes, so they reach the Builder:

- The comment on the made-up conflict says "between two real clauses, only one of which the answer below cites". It becomes three clauses, two of them cited (`stories/answer/AnswerCard.stories.tsx:57`).
- The Playwright test "answered several conflicts: both markers with their own conflicts" becomes one "Sources disagree" marker holding both titles (`tests/storybook/answer-card.spec.ts:131`). "Another source disagrees" is still covered by the one-side story.
- `tests/app/answer.test.ts:139` counts `>Conflicting<` exactly and will need the new tag text.

## Open questions

None.
