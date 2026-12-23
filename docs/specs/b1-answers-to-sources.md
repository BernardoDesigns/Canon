# SPEC: B1 a written answer becomes a source

Status: shipped 2026-12-23, PR #90

## Goal

An answer a person wrote in Review becomes a dated document in `raw/`, word for word, so compile can quote it like any other source.

Core task: Turn the answer saved about gift cards into a document Canon can quote.
Core task done when: "answers halden-goods: 1 written"
Form after an edit: none, it is a command
Focus when gone: none, it is a command
Button version: a command that copies text into a file. Model needed for: nothing, build the button

## User and core tension

User: the person who runs compile, after answers were saved in Review
Arrives from: a terminal, right before `/compile`

They want people's answers to count as evidence, but evidence that nobody can invent or quietly change.

Promises:

- An answer file is never edited or deleted, only added to
  Check: `npx vitest run tests/engine/answers.test.ts` | against: fake
  Kept when: "earlier files untouched"
- An answer nobody saved can't pass as a person's
  Check: `npx vitest run tests/engine/answers.test.ts` | against: fake
  Kept when: "an invented answer fails lint"

## Acceptance criteria

- [ ] `npm run answers -- <company>` reads `review/<company>/decisions.jsonl` and writes `raw/<company>/<day it was decided>/answer-<question id>.md`. With no company it does every one.
- [ ] The file holds the question, the day and the answer, word for word. It never holds the person's email: that stays in `review/`.
- [ ] Only the last decision on a question counts. If that isn't a written answer, nothing is written.
- [ ] Running it again writes nothing. A changed answer is a new file: in its own day's folder, or ending in `.2.md` on the same day. Saving the same words again adds nothing.
- [ ] Only a topic no document covers and a missing document get a file. An answer to sources that disagree, or to planted instructions, is skipped, and the command says so and why.
- [ ] An answer to a question that isn't in the company's `open-questions.md` is skipped and named.
- [ ] Lint fails an `answer-*.md` file in `raw/` whose question, day or words don't match a saved decision of the same company.
- [ ] On a question's form, the button that leaves a decision as it was says "Cancel".

## States to cover

- default
- empty
- longest string
- answer written
- run again
- changed the same day
- changed another day
- skipped conflict
- unknown question
- one item
- many items
- least room | does not apply: nothing new on screen, only a button's label
- selected | does not apply: nothing new on screen, only a button's label
- shortest content | does not apply: nothing new on screen, only a button's label

## Data to cover

- Longest realistic string: an answer, 5,000 characters, the server's cap (`MAX_OVERRIDE_CHARS` in `lib/kb/validate.ts`)
- Awkward text: an answer with several paragraphs, a heading, a quote mark or a line that says "## Answer"
- Counts: 0, 1 and many answers
- Fixture source: made-up companies in a throwaway folder, from `tests/engine/fixture.ts`

## Motion to cover

none, no motion

## Visual baseline

none, a command. The "Cancel" button is in the "Review/Review page" stories.

Sketch: none, nothing new on screen

## Out of scope and protected paths

Out of scope:

- Compiling an answer and the gift card example (B2). No file is added to `raw/` in this ticket
- Written answers to sources that disagree. Both documents would still be quoted, so that needs a rule of its own
- Taking back an answer that was already written to `raw/`

Changed on Bernardo's yes of 2026-12-23 ("yes engine can be unlocked"), and locked again in the same pull request:

- `engine/answers.ts` (new), `engine/cli.ts`, `engine/lint.ts`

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

G9: about 120 source lines. Stop and ask past 420.

Also:

- No model calls
- No real decision and no real answer file is written while building or testing
- `CLAUDE.md` says what an `answer-*.md` file is, and `CHANGELOG.md` is updated under Unreleased

## Open questions

none
