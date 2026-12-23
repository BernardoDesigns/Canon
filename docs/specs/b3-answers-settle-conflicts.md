# SPEC: B3 a written answer settles a disagreement

Status: shipped 2026-12-23, PRs #92, #93 (`docs/specs/fold-away-sources.md`) and #97

## Goal

When a person answers a question where two documents disagree, Canon quotes the person from that day on, and still says that the documents disagree.

Core task: Ask something two documents disagree on, after a person has answered it.
Core task done when: "Answered by a person" + "We just changed it to 7 days"
Form after an edit: none, nothing new on screen in this part
Focus when gone: none, nothing new on screen in this part
Button version: a rule in code, no judgment. Model needed for: nothing, build the button

## User and core tension

User: someone asking a policy question, and the person who settled it in Review
Arrives from: the Ask page

They want one clear answer, but not one that hides that two documents still say different things.

Promises:

- From the day a person answers, neither document is quoted on that point. For an earlier day, both are
  Check: `npx vitest run tests/engine/settled.test.ts` | against: fake
  Kept when: "stands in for both documents from the day it was given"
- An answer that quotes the person always lists the disagreement, added by code and not by the model
  Check: `npx vitest run tests/engine/settled.test.ts` | against: fake
  Kept when: "still lists the disagreement and who settled it"
- Nothing is settled without an answer a person saved
  Check: `npx vitest run tests/engine/settled.test.ts` | against: fake
  Kept when: "fails one with no saved answer of a person behind it"

## Acceptance criteria

### Parts

1. The rule (this part): the engine, lint, the compile steps, and the data the app needs
2. How it looks on the answer card, the clause page, the Wiki and the Graph view. The owner picks the look in Storybook
3. The refund example from start to finish, with a made-up answer from the owner and one live run

### Criteria

- [x] `npm run answers` writes an answer to sources that disagree into `raw/`, like any other. When the conflict is `two-views` it is skipped, and the command says why.
- [x] A conflict page lists the clause that quotes the answer in `settled_by`. `resolution` stays `open`.
- [x] A search that finds either document gives the model the person's answer in its place, in the same position and under the same caps.
- [x] The answer lists the conflict with `settled_by`. If the person's words aren't quoted, the conflict is listed without it.
- [x] An answer that has ended no longer stands in: both documents are quoted again.
- [x] A newer document that disagrees with the answer is a conflict of its own, and an answer citing one side alone fails the grounding check.
- [x] A document that is also in a conflict nobody settled is still given to the model, next to the person's answer.
- [x] Lint fails a `settled_by` that doesn't quote a saved answer to that question, an answer the person has since replaced, and an answer to a conflict that no page lists.
- [x] The clause data names the answer that settles a conflict (`settled_by`), and an answer sends the titles of both sides.

## States to cover

Nothing visible: part 1 is a rule in the engine, and part 2's SPEC covers what shows

- default
- not settled
- the day before the answer
- the day of the answer
- answer ended
- answer replaced
- newer document disagrees
- in two conflicts
- both may be right
- least room | does not apply: nothing new on screen
- selected | does not apply: nothing new on screen
- shortest content | does not apply: nothing new on screen
- longest string
- empty
- one item
- many items

## Data to cover

- Longest realistic string: an answer, 5,000 characters, already covered by B1's tests
- Awkward text: an answer that shares no words with the question, so only the documents are found
- Counts: a conflict with 0 and 1 answers, and a clause in 1 and 2 conflicts
- Fixture source: a made-up company in a throwaway folder, from `tests/engine/fixture.ts`

## Motion to cover

none, no motion

## Visual baseline

none, nothing new on screen in this part

Sketch: none, part 2 brings the options

## Out of scope and protected paths

Out of scope:

- The Review choice that one document is right ("Terms of Service is right"). It saves, and nothing uses it yet
- Any change to Halden's or Brightwater's wiki, `raw/` or recorded answers
- Checking that an answer covers everything the two documents said. What it leaves out isn't quoted

Changed on Bernardo's yes of 2026-12-23 ("plan approved you can unlock engine and the other for the first PR"), and locked again in the same pull request:

- `engine/answers.ts`, `engine/conflicts.ts`, `engine/demo.ts`, `engine/lint.ts`, `engine/retrieve.ts`, `engine/wiki.ts`
- `lib/kb/clause.ts`, `lib/kb/fixtures/index.ts`, `lib/kb/server.ts`, `lib/kb/types.ts`

Protected paths. No other file under these changes:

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

G9: under 150 source lines. Stop and ask past 420.

Also:

- No model calls, and the prompt is unchanged
- No real decision and no real answer file is written while building or testing

## Open questions

none
