# SPEC: C1 conflict labels

Status: shipped 2026-12-22, PR #79

## Goal

When two sources disagree, Canon's record of it says how Canon reads the disagreement: a real conflict, one source out of date, or two views that can both be right. Nothing on screen changes until the badge (C2) uses it.

Core task: none, visual-only
Proof: `npx vitest run tests/api/clauses.test.ts` reads the label from the real wiki through the real clause reader
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes

The three labels, and the word each has in the data:

- **Real conflict** (`contradiction`): both sources are current and can't both be right. Compile also uses this when it isn't sure.
- **Superseded** (`superseded`): one source looks out of date. The label never says which one.
- **Two valid views** (`two-views`): both can be right, because they cover different cases.

A label is only Canon's reading. The conflict stays open until a person settles it, and answers still cite both sides.

Halden's refund timing is the only conflict in the wiki, and it is a real conflict. The other two labels appear only in tests and one story for now. A page with a missing or misspelled label fails lint, and is read as a real conflict until it is fixed, so the disagreement is never dropped.

## User and core tension

User: someone checking what Canon knows, often a reviewer looking at Canon as a portfolio piece
Arrives from: a clause page or an answer whose sources disagree

They want to know what kind of disagreement it is, and must never take Canon's reading for a ruling.

Promises:

- Answers still cite both sides.
  Check: `npx vitest run tests/engine/respond.test.ts` | against: fake
  Kept when: "is disputed"
- A label never closes a conflict or picks a side.
  Check: `npx vitest run tests/engine/lint.test.ts` | against: fake
  Kept when: "open-conflict"

## Acceptance criteria

- [ ] Every conflict record carries exactly one of the three labels, and lint fails if it's missing or misspelled.
- [ ] The compile rules define each label, ask for a one-line reason, and forbid blending two sources into one statement.
- [ ] A label never closes a conflict or picks a side.
- [ ] The label reaches the clause page's data and the answer's data. A clause with no conflict has none.
- [ ] The refund eval question fails if its answer carries the wrong label.
- [ ] The recorded demo answers and Storybook data carry the label too.
- [ ] No model calls, no change to the answering prompt, and nothing changes on screen.

## States to cover

Nothing visible: the label arrives in the data here, and C2 draws it.

- real conflict
- superseded
- two valid views
- no conflict
- label missing
- label misspelled

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: none, nothing on screen changes

## Out of scope and protected paths

Out of scope:

- The badge on the clause (C2)
- Settling a conflict, which stays with a person
- Retrieval, the grounding check and the answering prompt

Nine protected files change. The owner approved them by name on 2026-12-22 and opened the lock for this build:

- `engine/conflicts.ts`: the three labels, and the label on each open conflict
- `engine/lint.ts`: fails a missing or misspelled label
- `engine/evals.ts`: a question can expect a label
- `engine/eval-run.ts`: scores it
- `lib/kb/types.ts`: describes the label on a clause
- `lib/kb/clause.ts`: puts it there
- `lib/kb/client.ts`: a small logged follow-up, a reply's body can't overwrite its real status
- `lib/kb/fixtures/halden-goods.ts`: regenerated
- `lib/kb/fixtures/brightwater-labs.ts`: regenerated

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`, except the files named above
- `app/api/`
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

G9: about 85 source lines (60 x 1.4). Stop and ask past 350.
Split: PR 1 the label on the record (C1); PR 2 the badge on the clause (C2)
Riskiest slice: the label on the record. Why riskiest: if a label could close a conflict or hide one, an answer would cite one side as if it were settled.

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
- The lock in `.claude/lane-rules.json` is closed again before the pull request opens

## Open questions

none
