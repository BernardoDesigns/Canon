# SPEC: S1a clause data

## Goal

The browser can ask Canon for one clause and get what someone needs to check an answer against it: the exact words, whether the rule holds, and the other wording to compare it with. Nothing on screen changes until S1b and S1c use it.

Core task: none, visual-only
Proof: `npx vitest run tests/api/clauses.test.ts` reads the real wiki and source files through the real route
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes

## User and core tension

Someone who just got an answer and wants to check it before relying on it, often a person reviewing Canon as a portfolio piece. That is a judgement the owner agreed to, not research. They need enough to judge the rule for themselves, and must never be sent anything that belongs to another company.

Promises:

- The quote I'm reading is exactly what the source says.
  Check: `npx vitest run tests/api/clauses.test.ts` | against: real
  Kept when: "Items may be returned within 14 days of delivery"
- I can always tell if this rule is no longer in force, or if another source disagrees.
  Check: `npx vitest run tests/api/clauses.test.ts` | against: real
  Kept when: "Refund timing: 10 business days vs 5 days"
- I never see another company's rules.
  Check: `npx vitest run tests/api/clauses.test.ts` | against: real
  Kept when: "No such clause for this company."

The owner's fourth promise, "Checking a quote never loses my answer or my place", is for S1b and S1c, which are the parts someone sees.

## Acceptance criteria

- [ ] Asking for a clause returns its exact quote, title, plain words, dates, source and policy.
- [ ] It includes the other wording: the source that disagrees if there is one, otherwise another version. An old version gets the one in force, and the current version gets the one before it.
- [ ] It says when a clause has ended, needs review, or is disputed.
- [ ] A clause from another company, or one that doesn't exist, gets the same reply: "No such clause for this company."
- [ ] Reading needs the same sign-in as asking. The read-only demo is open to everyone.
- [ ] Reading a clause never calls the model and never uses up one of the day's 25 questions.
- [ ] Each quote in an answer comes with its clause's real title, in the demo too.
- [ ] Nothing on screen changes yet.

## States to cover

Nothing visible: the data arrives here, and S1b and S1c draw it.

- current rule with an older version
- replaced rule
- two sources that disagree
- rule that needs review
- missing optional fields
- many items
- longest string
- clause that doesn't exist
- clause from the other company

## Data to cover

- Longest realistic string: a quote, 250 characters (`halden-goods/clauses/data-collected@v1`). Covered by "longest string"
- Missing optional fields: no other wording to compare with, true of most clauses. The reply says there is none. Covered by "missing optional fields"
- No list is shown. A rule that appears in two documents, the most any has today, is `halden-goods/clauses/damaged-or-wrong-items@v1`. Covered by "many items"
- Fixture source: the real pages in `wiki/` and `raw/`, and the copies of them in `lib/kb/fixtures/`

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/clause-page/

## Out of scope and protected paths

Out of scope:

- The clause page and the links on quotes (S1b)
- The panel, its slide and the marked differences (S1c)
- A page for conflicts: dropped by the owner on 2026-12-20, since the panel shows both wordings. It comes back if three sources ever disagree
- Policy, topic and source pages, and a list of clauses (S2)
- "Today" in the company's own time zone (a follow-up in the plan)

Seven protected files change. The owner approved them by name on 2026-12-20 and opened the lock for this build:

- `app/api/[tenant]/clauses/[clause]/route.ts` (new): the address the browser asks
- `lib/kb/clause.ts` (new): puts the clause and its other wording together
- `lib/kb/server.ts`: reads the clause, and adds the titles to an answer
- `lib/kb/client.ts`: asks for the clause
- `lib/kb/types.ts`: describes it
- `lib/kb/demo.ts`: adds the titles to a recorded answer
- `lib/kb/fixtures/index.ts`: the same in Storybook

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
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

G9: about 195 source lines (140 x 1.4). Stop and ask past 350.
Split: PR 1 send one clause to the browser (S1a); PR 2 the clause page and its links (S1b); PR 3 the panel beside the answer (S1c)
Riskiest slice: sending one clause to the browser. Why riskiest: if it can't carry the exact words for the right company only, the page and the panel have nothing to show.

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
