# SPEC: S1c, the clause panel beside the answer

Status: shipped 2026-12-21, PR #64

Approved as shown: Acceptance criteria | "your picks" | 2026-12-21 11:00

## Goal

On a desktop, someone checking a quote reads its clause in a panel beside the answer, with the answer still on screen, and closes it to carry on where they were.

Core task: Canon has told you customers have 14 days to return something. Find out how many days they had under the rule before, without leaving your answer.
Core task done when: "Earlier version" + "How many days do I have to return something?"
Form after an edit: none, the panel has no form to edit
Focus when gone: when the panel closes, by Close, Esc or the window narrowing below 66rem, focus lands on the quote's name that opened it
Button version: opening, swapping and closing the panel are plain code. Model needed for: nothing, build the button

The panel shows what the clause page shows since S1b part 2, so the plain words keep their AI label and, as that SPEC settled, none of the six AI states applies to them.

## User and core tension

User: someone who just got an answer and wants to check it before relying on it
Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo

Checking a quote must not cost the answer. On a wide screen the evidence sits beside the answer instead of replacing it, and closing it puts the reader back on the quote they opened.

Promises:

- Checking a quote never loses my answer or my place.
  Check: `npm run test:storybook -- tests/storybook/clause-panel.spec.ts` | against: fake
  Kept when: "How many days do I have to return something?" + "Return window, version 2"
- The quote I'm reading is exactly what the source says.
  Check: `npm run test:storybook -- tests/storybook/clause-panel.spec.ts` | against: fake
  Kept when: "Items may be returned within 14 days of delivery"

## Acceptance criteria

- [ ] From 66rem wide, pressing a quote's name on an answer opens that clause in a panel beside the answer, on the live and the demo Ask pages. The address does not change.
- [ ] Below 66rem, a quote's name opens the clause page, as it does on `main`.
- [ ] The panel is 30rem wide and shows what the clause page shows, in the same order: title and status, the plain words, any warning, then "The evidence" with the quote and the other wording.
- [ ] The panel's header has a Close button and an "Open as a page" link to the clause's own page. It has no "Back to your answer".
- [ ] When the panel opens, focus moves to the clause's title in it. Close or Esc closes it, and focus goes back to the quote's name that opened it.
- [ ] The answer stays readable, scrollable and usable while the panel is open. The panel does not block the page.
- [ ] While the panel is open, the side nav folds to its icons (Carbon's rail), with each section's name still given to assistive tech and shown on hover or focus. It folds over the slide's 240ms and comes back over the close's 150ms, at once with reduced motion. The demo page keeps its two columns in DOM order. Owner's pick, 2026-12-21: at 66rem the answer was left 154px wide with the full nav.
- [ ] Pressing another quote's name while the panel is open swaps its content, without sliding again.
- [ ] A link inside the panel to another clause ("Version 1", the other source) swaps the panel to that clause. Close still returns focus to the quote that first opened the panel.
- [ ] If the window narrows below 66rem while the panel is open, the panel closes and focus goes back to the quote's name.
- [ ] Loading and failing behave as on the clause page: a loading line while it loads, "Try again" when it can't load, "Sign in" when signed out. Opening a clause never uses up a question.
- [ ] The panel slides in from the right over 240ms, and the answer column narrows over the same 240ms. Closing takes 150ms. With reduced motion on, it opens and closes at once.
- [ ] Opening the panel announces the clause's title once. announced: the clause's title, by the focus moving to it. focus: moves to the panel's title

## States to cover

- default
- newer version
- sources disagree
- no change
- swapped
- closed
- loading
- error
- signed out
- hover
- focus
- least room
- shortest content
- longest string
- missing optional fields
- one item
- empty | does not apply: a clause always has a quote
- selected | does not apply: the panel's title names the open clause

Every one at desktop width, 66rem and up, in light and dark. Below 66rem there is no panel, and "closed" there is the answer as on `main`.

## Data to cover

- Longest realistic string: the other wording of Refund timing (Terms of Service), 174 characters (`halden-goods/clauses/refund-timing-terms@v1`). Covered by "longest string"
- Shortest: Refund timing (shipping page), 61 characters (`halden-goods/clauses/refund-timing-shipping@v1`). Covered by "shortest content"
- Missing optional fields: no other wording and no conflict, true of most clauses. Covered by "missing optional fields" and "no change"
- Other wordings: 0 is "no change"; 1 is "one item", the default. More never happens, because the clause data sends one other wording
- Fixture source: `fixtureClient` in `lib/kb/fixtures/`, the compiled wiki of the demo companies, which the owner accepted as the data for this proof of concept on 2026-12-20

## Motion to cover

- panel-slide | state: default | starts: click on "Return window, version 2"

## Visual baseline

The motion, from the sketch's m4 settings: the panel slides in from the right, `translateX(100%)` to none, over 240ms with `cubic-bezier(0.2, 0, 0.38, 0.9)` and no delay. The answer column narrows by 30rem over the same 240ms. Closing reverses it over 150ms. Use Carbon's motion tokens for these values. Off with reduced motion.

The panel as drawn in docs/sketches/clause-plain-words/motion-panel-240ms-desktop.png: a 30rem column on the right under the header, with a structural border on its left, holding the S1b part 2 clause page in the opt-6 order. The answer card and the Ask pages otherwise look as they do on `main`.

Sketch: docs/sketches/clause-plain-words/

## Out of scope and protected paths

Out of scope:

- A panel below 66rem, or one that covers the answer on a phone. The page stays the phone's way in
- A history inside the panel, such as a back step after swapping to another clause
- Showing which quote is open on the answer
- Listing three or more versions, owed in docs/atelier-status.md
- Policy, topic and source pages, search and a list of clauses (S2)
- Any model call
- New npm packages, including `@carbon/ibm-products`. The panel is Canon's own, with IBM's SidePanel as a reference for how it behaves

Protected paths. No file under these changes:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
- `lib/kb/`
- `raw/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity
- G2 Types
- G3 Lint/format | exception: Canon has no eslint or prettier, and `npm run lint` checks the wiki
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene
- G10 Taste
- G11 Motion | exception: part 1's Carbon loading spinner still turns under reduced motion. This build doesn't touch it, and it is owed as its own fix. Also the layout-shift check: the answer column narrows by the panel's width when the person opens it, over the slide's 240ms, which the owner accepted on 2026-12-21. The owner's later pick the same day, folding the side nav over the same 240ms, moves the page left by the nav's width and is part of that shift.

G9: about 250 source lines, from the plan's estimate. Stop and ask past 350.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased
- The film runs against the app on :3000, which refuses more than 20 requests a minute from one address (`auth/limits.ts`, locked). Film the panel at lg only, in a run of its own, and check the app's log for 429 before blaming a selector
- A hand check in the real app at desktop width, run by Claude first: from an answer, open Return window version 2 in the panel, see "Earlier version", press Version 1, then Close, and land on the same quote with the answer unchanged

## Open questions

none
