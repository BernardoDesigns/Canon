# SPEC: S6b saving a decision on an open question

Status: shipped 2026-12-23, PR #89

## Goal

What a person decides about an open question is kept, and the Review page shows the question as settled from then on.

Core task: Settle the refund question for good, then find what was decided.
Core task done when: "Settled" + "Terms of Service is right"
Form after an edit: the person's own words, always, as in S6a
Focus when gone: "Save the decision" goes when it is saved, focus lands on "Settled", as in S6a
Button version: a form that adds one line to a file. Model needed for: nothing, build the button

## User and core tension

User: a support lead with a few minutes between customers, clearing what the documents don't settle
Arrives from: Review in the side nav, signed in, with nothing picked. A demo visitor arrives with no sign-in, on the same list

They want a settled question off the list, but still need to find it when someone asks why.

Promises:

- A decision is never lost or changed, only added to
  Check: `npx vitest run tests/api/decisions.test.ts` | against: fake
  Kept when: "earlier lines untouched"

## Acceptance criteria

- [ ] Saving adds one line to `review/<company>/decisions.jsonl`: the question's id, the outcome, the document or the answer, the reason, who and when. Nothing else is written.
- [ ] The server refuses a question that isn't this company's, a document that isn't one of the question's, a document for a question where sources don't disagree, an answer with no words, and a close with no reason.
- [ ] Who decided comes from the sign-in, never from what was sent.
- [ ] A settled question leaves the counts and the reason lists. It stands under "Settled" on the first step, with the day it was decided.
- [ ] After a reload it is still settled. The last decision on a question is the one shown.
- [ ] When every question is settled, the page says nothing is open and still lists what was settled.
- [ ] The read-only demo and a hosted copy show a note in place of the form: decisions are made in a local copy of Canon.
- [ ] If the decisions can't be loaded, the page says so and offers "Try again". It never shows a settled question as open because of a failure.
- [ ] If someone leaves before saving, what was typed is discarded, silently on purpose, as in S6a.
- [ ] It doesn't scroll sideways at 320px, and uses only Canon tokens and Carbon components.

## States to cover

- default
- empty
- selected
- least room
- shortest content
- longest string
- one item
- many items
- settled in the list
- all settled
- read-only demo
- hosted copy

## Data to cover

- Longest realistic string: an answer, 5,000 characters, the server's cap (`MAX_OVERRIDE_CHARS` in `lib/kb/validate.ts`). Covered by "longest string"
- Counts: 0 covered by empty: nothing was ever filed; 1 and many settled questions, where many means every question the company has
- Fixture source: the real questions in `lib/kb/fixtures/`. Settled ones are made up in the story

## Motion to cover

none, no motion

## Visual baseline

The "Review/Review page" stories.

Sketch: none, it extends the picked review-list layout and Bernardo edits the design next

## Out of scope and protected paths

Out of scope:

- The demo can't tell that a question was settled. Decisions name a person, so reading them needs a sign-in. The demo shows every question as open
- Saving the answer as a new source document (item B)
- Taking a question on as its owner

Changed, on Bernardo's yes of 2026-12-23 ("yes you can unlock and make those changes"), and locked again in the same pull request:

- `lib/kb/types.ts`, `lib/kb/validate.ts`, `lib/kb/server.ts`
- `lib/kb/fixtures/index.ts`, so the stories' stand-in answers as the server does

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

G9: about 230 source lines. Stop and ask past 420.

Also:

- Mock mode only, no model calls
- No real decision is written while building or testing: only a person decides
- `CHANGELOG.md` is updated under Unreleased

## Open questions

none
