# SPEC: S6a settling a question, in Storybook

Status: shipped 2026-12-23, PR #88

## Goal

A person can say what settles an open question, right under what the documents say about it. This ticket builds the step in Storybook. S6b saves the decision and turns it on in the app.

Core task: The Terms of Service are right about refunds. Say so, and why.
Core task done when: "Settled" + "Terms of Service is right"
Form after an edit: the person's own words, always. A failed save keeps them, and "Change the decision" opens the form with the decision in it
Focus when gone: "Save the decision" and "Keep the decision" go when the decision shows, focus lands on "Settled"; "Change the decision" goes when the form opens, focus lands on "Settle it"
Button version: a form with three choices. Model needed for: nothing, build the button

## User and core tension

User: a support lead with a few minutes between customers, clearing what the documents don't settle
Arrives from: Review in the side nav, signed in, with nothing picked. A demo visitor arrives with no sign-in, on the same list

They want to clear the question fast, but a decision is kept for good and others will rely on it.

Promises:

- Canon never picks a side
  Check: `npm run test:storybook -- tests/storybook/decide.spec.ts` | against: fake
  Kept when: "What settles it?"

## Acceptance criteria

- [ ] Under a question stands "Settle it", with nothing picked and no choice suggested.
- [ ] When sources disagree, each document can be picked as right, by its title. Every question also has "I'll write the answer" and "Close it without an answer".
- [ ] An answer is kept word for word. Closing needs a reason. Any other choice can have one.
- [ ] Saving with something missing says what, at that field, and puts the focus there. Nothing is sent.
- [ ] While it saves, a second press sends nothing.
- [ ] A failed or refused save says why, and what was typed stays.
- [ ] A settled question shows the decision, the reason, who decided and the day. "Change the decision" opens it again, and "Keep the decision" leaves it as it was.
- [ ] If someone leaves before saving, what was typed is discarded, silently on purpose: nothing was decided.
- [ ] The app itself shows none of this until S6b.
- [ ] It works by keyboard alone, doesn't scroll sideways at 320px, and uses only Canon tokens and Carbon components.

## States to cover

- default
- empty
- selected
- error
- least room
- shortest content
- longest string
- one item
- many items
- saving
- save failed
- save refused
- settled
- changing a decision

## Data to cover

- Longest realistic string: an answer, 5,000 characters, the server's cap (`MAX_OVERRIDE_CHARS` in `lib/kb/validate.ts`). Covered by "longest string"
- Counts: 0 covered by empty: nothing is picked; 1 and many, where many means two documents to pick from, the most in the data
- Fixture source: the real questions in `lib/kb/fixtures/`. The saved decision is made up in the story

## Motion to cover

none, no motion

## Visual baseline

The "Review/Review page" stories, which this sits under.

Sketch: none, it extends the picked review-list layout and Bernardo edits the design next

## Out of scope and protected paths

Out of scope, for S6b:

- Saving a decision. Today a decision can only point at a wiki page, and a gap such as gift cards has none, so the record needs the question's id. That changes locked files: `lib/kb/types.ts`, `lib/kb/validate.ts`, `lib/kb/server.ts` and `lib/kb/fixtures/`
- Taking settled questions out of the counts and the list
- The read-only demo's "local only" note
- Saving the answer as a new source document (item B)

Dropped, against Ramm's four outcomes: "follow up on a date". An unsettled question already stays open, and nothing in Canon would remind anyone. "Work it in" and "record as a decision" are both "I'll write the answer".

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

G9: about 205 source lines. Stop and ask past 420.

Also:

- Mock mode only, no model calls
- `CHANGELOG.md` is updated under Unreleased

## Open questions

- The three choices are Claude's recommendation, taken on Bernardo's word of 2026-12-23: "I accept all your recommendations". Owner: Bernardo
