# SPEC: S3c the Graph view as a table, with the pressed rule's words

Status: shipped 2026-12-22, PR #77

Replaces: docs/specs/s3-graph-view.md

## Goal

A reviewer can read at a glance which documents each rule of a policy is quoted from and what Canon related it to, and can press a rule to read its exact words beside the table.

Core task: Find out what the return window rule says, word for word, and which document it is quoted from.
Core task done when: "Items may be returned within 14 days of delivery for a refund to your original payment method." + "Returns Policy (effective March 1, 2026)"
Form after an edit: none, the page replaces no editable form
Focus when gone: the words and links go when their rule is pressed again, focus stays on that rule; they also go when the policy changes, focus stays on the policy switch
Button version: links are drawn as already tagged, written when the wiki is compiled. Model needed for: nothing, build the button

## User and core tension

User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
Arrives from: the Wiki, signed in or in the read-only demo

They want every link of a policy on one screen, but lines between many pages overlap until nothing can be read. The table wins because each link is one mark in one cell, and the words are one press away.

Promises:

- let's us see the language of the selected node
  Check: `npx playwright test tests/storybook/graph-view.spec.ts` | against: fake
  Kept when: "Items may be returned within 14 days of delivery for a refund to your original payment method."
- this design clearly points to its source
  Check: `npx playwright test tests/storybook/graph-view.spec.ts` | against: fake
  Kept when: "Quoted from"

## Acceptance criteria

- [ ] From 672px wide, the table replaces the boxes and lines: one row per rule, in today's order, with a column per source and per related page.
- [ ] The legend shows each icon with its meaning. With nothing related, the "Related to" column and its legend entry are gone.
- [ ] A screen reader hears "Quoted" or "Related" for each icon.
- [ ] A rule whose sources contradict each other says "Sources disagree" under its name.
- [ ] Pressing a rule highlights its row and shows its name, exact quote, "Open this rule" and its links. announced: the name, the number of links and the quote. focus: stays on the rule.
- [ ] Only rules can be pressed. Pressing the same rule again, or changing policy, clears the panel.
- [ ] From 1200px, the panel opens on the right, in room the page always leaves for it, so a press never moves the table. Below 1200px, it sits under the table. With nothing pressed there is no panel, and the line under the title says "Press a rule to read its exact words and see its links." (Changed 2026-12-24: the hint stood alone in an empty panel, and the owner found it "out of place". "It should fit with the page's main content if its not redundant".)
- [ ] A panel too long for the screen scrolls on its own, and the keyboard can reach all of it.
- [ ] "Open this rule" opens the rule's page, which has "Back to the Wiki".
- [ ] While loading, the space for the table is held. If loading fails or there are no rules, neither shows.
- [ ] Phones keep today's message.

## States to cover

- default
- hover
- focus
- empty
- least room
- selected
- shortest content
- longest string
- one item
- many items
- nothing related
- sources disagree
- panel under the table
- loading
- error

## Data to cover

- Longest realistic string: a quote, "Personal information collected" under Halden's Privacy, 250 characters. The longest rule title is "Return window for orders delivered before March 1, 2026", 54 characters. Covered by "longest string"
- Shortest real value: a rule title, "Cookies", 7 characters, under Privacy. Covered by "shortest content"
- One rule: Brightwater's Expenses. Covered by "one item"
- The most is Halden's Returns: 7 rules in force from 2 sources, with one related page. Covered by "many items"
- Most policies have nothing related, such as Warranty. Covered by "nothing related"
- Refunds' two rules disagree. Covered by "sources disagree"
- "least room" is the page at 672px, the narrowest width that gets the table
- Storybook's empty case returns no rules. Covered by "empty"
- Fixture source: the list from `fixtureClient(...).wiki()`, as it is

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/graph-view-lines/opt-4-final-pressed.png

Sketch: docs/sketches/graph-view-lines/

The words column is the pick of docs/sketches/graph-view-words/ (opt-2). Its settings, as measured on the table: 20rem wide, on the right from a 75rem (1200px) window. The icons are Carbon's filled checkmark and its link, the link in `--canon-color-info`. The legend reads "Quoted word for word from this source" and "Related. Canon made this link, no quote says it".

## Out of scope and protected paths

Out of scope:

- The phone message, the way in from the Wiki and the policy switch, which stay as they are
- Pressing a source or a related page
- Any change to the data the page gets

Protected paths:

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
- G11 Motion

G9: about 294 source lines (210 x 1.4). Stop and ask past 350.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line, or in the light lane the sketch check

Also:

- Mock mode only, no model calls
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased
- The sketch stories `stories/sketches/GraphLines.stories.tsx` and `stories/sketches/GraphWords.stories.tsx` are removed
- The lanes, their lines and the code only they used are removed

## Open questions

none, both sketch rounds are picked
