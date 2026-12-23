# SPEC: the open questions queue

Status: shipped 2026-12-22, PRs #85 and #86

## Goal

When Canon finds something the documents don't settle, it files one question for a person instead of guessing, and the app can list a company's questions in one call. Nothing on screen changes until the Review list (S5) uses it.

Core task: none, visual-only
Proof: `npx vitest run tests/engine/questions.test.ts` reads the real `open-questions.md` files through the real reader
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes

Four things get filed, and the word each has in the data:

- **Sources that disagree** (`conflict`): one item for each open conflict page.
- **A missing document** (`missing-source`): a source mentions a document that isn't in `raw/`.
- **Planted instructions** (`planted-instructions`): a source tells an AI what to do.
- **A gap** (`gap`): no document covers the topic. The only kind with no source, so it says `none`.

That makes four items today: refund timing and gift cards for Halden, the Remote Work Policy and the planted line in the FAQ for Brightwater. Halden's note about brand voice leaves the list, because it is about Canon and the decisions log already has it.

## User and core tension

User: a reviewer who settles what the documents don't, often someone looking at Canon as a portfolio piece
Arrives from: Review in the side nav, once S5 draws the list

They want every loose end in one place, and must never take a filed question for a settled one, or a guess for a fact.

Promises:

- Canon only ever files an item as open. Closing one is a person's decision.
  Check: `npx vitest run tests/engine/questions.test.ts` | against: real
  Kept when: "only ever files an item as open"
- No disagreement and no flagged source goes without an item.
  Check: `npx vitest run tests/engine/questions.test.ts` | against: fake
  Kept when: "goes without an item"

## Acceptance criteria

PR 1, the record:

- [ ] `open-questions.md` holds one item per question, each with an id, kind, owner, status, date opened, source and a title that asks the question. Links to the pages it is about are optional.
- [ ] Every item compile files has the owner "unassigned" and the status "open".
- [ ] Lint fails an item that is missing its id, kind, owner, status, date or source, one whose status isn't "open", two items with one id, and a source outside the company's own `raw/` folder or not there.
- [ ] Lint fails an open conflict with no `conflict` item, and a flagged source with no item of the matching kind.
- [ ] The compile rules say what gets filed and how.
- [ ] The two companies have the four items named in the Goal.

PR 2, sending it to the app:

- [ ] One call returns every open question of a company, each with all of the above and its note in plain words.
- [ ] Reading it needs the same sign-in as asking. The read-only demo is open to everyone. An unknown company gets "No such knowledge base."
- [ ] Storybook's test data returns the same list as the route, and its loading, error and empty cases work.
- [ ] The Wiki list reads the index once and the wiki pages once per request, instead of twice each, and returns what it did before.

Both:

- [ ] No model calls, no change to the answering prompt, and nothing changes on screen.

## States to cover

Nothing visible: the data arrives here, and S5 draws it.

- conflict
- missing document
- planted instructions
- gap with no source
- longest string
- empty
- unknown company

## Data to cover

- Longest realistic string: an item's title, measured on the four real ones. Covered by "longest string"
- Only a gap has no source, and its list of sources is empty. Covered by "gap with no source"
- A company with no questions returns an empty list. Covered by "empty"
- The most items is 2 per company today
- Fixture source: the real `wiki/<company>/open-questions.md` files, and the copies of them in `lib/kb/fixtures/`

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: none, nothing on screen changes

## Out of scope and protected paths

Out of scope:

- The Review list (S5)
- Closing an item, naming its owner, and what a person's decision does to it (S6)
- Filing a question because someone asked something Canon couldn't answer
- Human answers as evidence (item B in the plan)

Eleven protected files change. The owner approved them by name on 2026-12-22, with the lock open once for each pull request.

PR 1:

- `engine/questions.ts` (new): reads the items
- `engine/lint.ts`: the checks above

PR 2:

- `app/api/[tenant]/questions/route.ts` (new): the address the browser asks
- `lib/kb/types.ts`: describes an item
- `lib/kb/server.ts`: reads them, and the Wiki list stops reading its pages twice
- `lib/kb/client.ts`: asks for them
- `lib/kb/fixtures/index.ts`: the same in Storybook
- `lib/kb/fixtures/types.ts`: describes the copies
- `lib/kb/fixtures/build.ts`: makes the copies
- `lib/kb/fixtures/halden-goods.ts`: regenerated
- `lib/kb/fixtures/brightwater-labs.ts`: regenerated

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`, except the files named above
- `app/api/`, except the file named above
- `lib/kb/`, except the files named above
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

G9: about 170 source lines (120 x 1.4). Stop and ask past 350.
Split: PR 1 the record and its lint check; PR 2 send the list to the app
Riskiest slice: the record and its lint check. Why riskiest: if a disagreement can go unfiled, the Review list looks complete when it isn't.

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
- The lock in `.claude/lane-rules.json` is closed again before each pull request opens

## Open questions

none
