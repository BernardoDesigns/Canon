# SPEC: C2 the kind of disagreement, on the clause

Status: shipped 2026-12-22, PR #80

## Goal

Someone reading a disputed clause sees what kind of disagreement it is, in a small tag with the "Another source disagrees" notice, on the clause page and in the panel beside an answer.

Core task: Canon has told you how long a refund takes, and two of the company's documents disagree about it. Find out what kind of disagreement Canon thinks it is.
Core task done when: "Real conflict"
Form after an edit: none, the clause page has no form
Focus when gone: none, nothing here takes the focus
Button version: the tag and its lines are plain text chosen by the label on the record. Model needed for: nothing, build the button

| Label | Tag | Line under it |
|---|---|---|
| Real conflict | Real conflict | Both sources are current, and they can't both be right. |
| Superseded | May be out of date | One of these sources looks out of date. |
| Two valid views | Both may be right | They seem to cover different cases. |

Under it, always: "This is Canon's reading. A person hasn't settled it."

## User and core tension

User: someone who just got an answer and wants to check it before relying on it
Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo

They want to know how serious the disagreement is, and must never take Canon's reading for a ruling.

Promises:

- The tag never says which source is right.
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "This is Canon's reading. A person hasn't settled it."

## Acceptance criteria

- [ ] A disputed clause shows exactly one tag, and any other clause shows none.
- [ ] A short line says it's Canon's reading and a person hasn't settled it.
- [ ] The tag never says which source is right.
- [ ] A screen reader reads the tag with the notice, and color is never the only cue.
- [ ] It fits at 375px, in light and dark, on the page and in the panel.
- [ ] No locked files change, and there are no model calls.

## States to cover

- default
- may be out of date
- both may be right
- no conflict
- needs review too
- longest string
- least room
- empty | does not apply: a disputed clause always has a label
- selected | does not apply: nothing in the notice can be selected
- shortest content | does not apply: the three wordings are fixed

## Data to cover

- Longest realistic string: a conflict title of 71 characters with nowhere to break, made up in `stories/answer/hand-made.ts`. Covered by "longest string"
- Fixture source: `fixtureClient` in `lib/kb/fixtures/`, the compiled wiki of the demo companies. It holds only a real conflict, so the stories for the other two change that clause's label

## Motion to cover

none, no motion

## Visual baseline

The clause page as it is on `main`. The tag is Carbon's small outline tag, the one "Unverified" already uses on this page.

Sketch: none, one tag and two lines inside an existing notice

## Out of scope and protected paths

Out of scope:

- The answer card, the Wiki and the Graph view, which stay as they are
- Settling a conflict, which stays with a person (S6)
- The label itself, which C1 shipped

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
- G11 Motion

G9: about 50 source lines (35 x 1.4). Stop and ask past 350.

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

## Open questions

none
