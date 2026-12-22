# SPEC: S2b the Wiki page

Status: shipped 2026-12-21, PR #73

## Goal

Someone can browse and search everything Canon knows about one company, policy by policy, and open any rule in force to check it. The Wiki page replaces its "coming soon" state with the list S2a sends.

Core task: Find the rule on how long you have to return something, and open it.
Form after an edit: none, the page replaces no editable form
Focus when gone: "Back to policies" goes when a phone shows the policies again, focus lands on the policy you came from
Button version: plain words are shown as already labelled, written when the wiki is compiled. Model needed for: nothing, build the button

## User and core tension

User: someone checking what Canon knows, often a reviewer looking at Canon as a portfolio piece
Arrives from: Wiki in the side nav, signed in, or with no sign-in in the read-only demo

They want to scan the whole wiki quickly and find one rule, and every rule they find has to be in force and carry its warnings.

Promises:

- every rule I'm shown is in force, with its warnings
  Check: `npx playwright test tests/storybook/wiki-page.spec.ts` | against: fake
  Kept when: "Sources disagree"

## Acceptance criteria

- [ ] From 42rem up, the policies are on the left, each with its count of rules in force, and the chosen policy's rules are on the right.
- [ ] On desktop the page opens on the first policy.
- [ ] Each rule shows its title and plain words, plus "Sources disagree", "Changed" or "Needs review" where it applies. The title links to its clause page.
- [ ] A search looks through each rule's title, plain words and quote. The counts beside each policy narrow to the matches, and the matched words are marked.
- [ ] On a phone the policies come first, and tapping one opens its rules with a "Back to policies" link. During a search, the policies with matches are light blue.
- [ ] With no match, it says "No rule mentions “lamp”" with a link to ask that question instead. On a phone this sits above the list.
- [ ] While loading, a skeleton of the list shows. If the list fails, a message and "Try again" show. A company with no rules gets the full empty state.
- [ ] A screen reader hears the number of matches as you type, and the focus stays in the search box. On a phone, "Back to policies" puts the focus on the policy you came from.
- [ ] The clause page's way back says "Back to the Wiki" when you came from here.

## States to cover

- default
- empty
- least room
- selected
- shortest content
- loading
- error
- searching
- no results
- longest string
- many items

## Data to cover

- Longest realistic string: a rule title, "Return window for orders delivered before March 1, 2026", 54 characters (`wiki/halden-goods/index.md`). Covered by "longest string"
- Shortest real value: a rule title, "Cookies", 7 characters. Covered by "shortest content"
- Storybook's empty case returns no rules. Covered by "empty"
- The most rules is Halden's 37 under 8 policies. Covered by "many items"
- Fixture source: the S2a list, from the real pages in `wiki/` and their copies in `lib/kb/fixtures/`, read through `fixtureClient(...).wiki()`

## Motion to cover

none, no motion

## Visual baseline

none, first build

Sketch: docs/sketches/wiki-navigator/

## Out of scope and protected paths

Out of scope:

- Policy, topic and source pages, and rules that have ended
- Any change to the list S2a sends
- The double read of the wiki per request (owed, needs the locked `lib/kb/`)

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

- G9 PR hygiene | exception: owner chose one PR at about 360, stop and ask past 420

G9: about 357 source lines (255 x 1.4). Stop and ask past 420.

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
- The sketch stories in `stories/sketches/WikiNavigator.stories.tsx` are removed

## Open questions

none
