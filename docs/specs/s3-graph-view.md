# SPEC: S3 the Graph view, how a policy is built

Status: superseded by docs/specs/s3c-graph-table.md, 2026-12-22, PR #77

Approved as shown: Acceptance criteria | "Your picks" | 2026-12-22 03:11
Approved as shown: States to cover | "Your picks" | 2026-12-22 03:11

## Goal

A reviewer can see how one policy is built, from the documents its rules are quoted from to the links Canon made on its own, and tell the two apart at a glance. The lanes open from the chosen policy on the Wiki.

Core task: Find which document the 14-day return rule is quoted from, and which of its links Canon made on its own.
Core task done when: "Returns Policy (effective March 1, 2026)" + "Tied together by Canon"
Form after an edit: none, the page replaces no editable form
Focus when gone: the list of a page's links goes when that page is pressed again, focus stays on that page
Button version: links are drawn as already tagged, written when the wiki is compiled. Model needed for: nothing, build the button

## User and core tension

User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
Arrives from: the Wiki, signed in or in the read-only demo

They want the whole chain on one screen, but graphs can be hard to parse. The lanes win by reading left to right, and every link says what backs it.

Promises:

- this design clearly points to its source
  Check: `npx playwright test tests/storybook/graph-view.spec.ts` | against: fake
  Kept when: "Quoted from"

## Acceptance criteria

- [ ] The chosen policy on the Wiki has a "See how it's built" link that opens the lanes for that policy. Below 42rem a plain line stands in its place: "See how it's built on a desktop or laptop."
- [ ] From 42rem up, four lanes read left to right: Sources, Rules, Policy and Related. Each lane has its name above it.
- [ ] Only "Quoted from" is backed by a quote, and it is a solid line. Every other link is Canon's (the policy a rule is part of, a version it replaces, sources that disagree, a topic that ties rules together, a rule named in another rule's plain words) and is a dashed line. A legend above the lanes says which is which, in words.
- [ ] Pressing a page draws its links strong and dims every other page and line, and lists its links below with what each is ("Quoted from", "Part of", "Replaces", "Sources disagree", "Tied together by Canon", "Named in the plain words") and a tag: "Backed by a quote" on "Quoted from", "Canon's link" on every other. Read from the other end, a source's links say "Quoted in", a policy's say "Includes" and a rule named by another says "Named by". Pressing it again clears it. announced: the page's name and its number of links. focus: stays on the pressed page.
- [ ] A rule in the list of links opens its clause page.
- [ ] A policy with no topic and no rule from elsewhere says so in the Related lane: "Nothing related here".
- [ ] A shared link opened below 42rem shows one message in place of the lanes, the legend and the policy switch, drawn like an empty state with a laptop pictogram: "View this from a larger screen" and "Open it on a desktop or laptop to see how (policy) is built." "Back to the Wiki" stays above it. The pick is opt-3 in `docs/sketches/graph-view-phone/`.
- [ ] A switch at the top changes policy without going back to the Wiki, and "Back to the Wiki" returns to that policy.
- [ ] Under the title, the page says when the policy was last updated: "Last updated (date)", the newest start date among its rules.
- [ ] During a search on the Wiki, the policies with matches are light blue in the policies list, at every width.
- [ ] While loading, a skeleton of the lanes shows, and below 42rem only the title. If the list fails, a message and "Try again" show. A company with no rules gets the full empty state.
- [ ] Every page in the lanes can be reached and pressed with the keyboard, in lane order.

## States to cover

- default
- empty
- least room
- selected
- shortest content
- loading
- error
- no links of its own
- longest string
- many items

## Data to cover

- Longest realistic string: a rule title, "Return window for orders delivered before March 1, 2026", 54 characters, and a source title, "Returns Policy (effective March 1, 2026)", 39 characters (`lib/kb/fixtures/halden-goods.ts`). Covered by "longest string"
- Shortest real value: a rule title, "Cookies", 7 characters, under Privacy. Covered by "shortest content"
- The most is Halden's Returns: 7 rules in force from 2 sources, with one topic. Covered by "many items"
- Most policies have one source and nothing in the Related lane. Covered by "no links of its own"
- Storybook's empty case returns no rules. Covered by "empty"
- Fixture source: the S2a list from `fixtureClient(...).wiki()`, with each rule's topics added by S3a

## Motion to cover

none, no motion

## Visual baseline

none, first build

Sketch: docs/sketches/graph-view/

## Out of scope and protected paths

Out of scope:

- Typed relationships between rules and defined terms as their own pages (a compile change, later)
- A map of the whole company, and lanes for sources or topics on their own
- Rules that have ended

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
- G9 PR hygiene | exception: one PR past the cap, on Bernardo's yes (2026-12-22), because the Wiki and this page share one loader and one failure block. Stop and ask past 460 source lines
- G10 Taste
- G11 Motion

G9: about 336 source lines (240 x 1.4). The first pass came to 413. Stop and ask past 460.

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
- The sketch stories in `stories/sketches/GraphView.stories.tsx` are removed

## Open questions

none, S3a added each rule's topics to the list (PR 75)
