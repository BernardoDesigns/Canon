# SPEC: S5 the Review list

Status: shipped 2026-12-23, PR #87

## Goal

Someone can see everything a company's documents leave open, why each one is open, and what the documents say about it. The Review page replaces its "coming soon" state with the questions Canon has filed.

Core task: Find out which of the company's documents disagree about refunds, and what each one says.
Core task done when: "10 business days" + "5 days"
Form after an edit: none, the page has no form
Focus when gone: the reason or question that was pressed goes when the next step opens, focus lands on that step's title; the way back goes when the step before is back, focus lands on the reason or question you came from; "Try again" goes when the list loads, focus lands on the page's title
Button version: a list, three steps and links. Model needed for: nothing, build the button

## User and core tension

User: a support lead with a few minutes between customers, clearing what the documents don't settle
Arrives from: Review in the side nav, signed in, with nothing picked. A demo visitor arrives with no sign-in, on the same list

They want to take in each step at a glance, but a question can't be judged without what the documents say.

Promises:

- each beat is scanable quickly and when you go from state to state the numbers are the anchor
  Check: `npm run test:storybook -- tests/storybook/review-page.spec.ts` | against: fake
  Kept when: "Sources disagree"

## Acceptance criteria

Step 1, the reasons

- [ ] Each reason a question is open for has a card that leads with its count, then its name and one line saying what it means. A reason with no question has no card.
- [ ] The four names are "Sources disagree", "Missing document", "Hidden AI instructions" and "Not covered".

Step 2, one reason

- [ ] The card's number is at the top, over the reason's name. Under it are only that reason's questions, numbered from 1, each with the day it was opened and its owner.

Step 3, one question

- [ ] The question's own number and the count, such as "1 of 4", stand in exactly the place the count had in step 2.
- [ ] It shows the question, the plain note, why it's open, the owner and the day it was opened.
- [ ] When sources disagree, it shows Canon's reading and both quotes, with what differs marked. They sit side by side when each has at least 20rem (320px), and stack when they don't.
- [ ] Any other question names the documents it comes from by title, or says that no document covers it.
- [ ] Nothing says which source is right, and there is no way to close a question or give it an owner.

Everywhere

- [ ] Each step has its own address, so the browser's Back button goes one step back, and a step can be reloaded, shared or opened in a new tab. An address for a question or reason that isn't there opens step 1.
- [ ] The left menu stays in all three steps.
- [ ] A clause opened from a quote has "Back to the question" as its way back.
- [ ] A loading list shows a skeleton. A failed one says why, with "Try again" or a sign-in. A company with nothing open gets the full empty state.
- [ ] When only the quotes fail to load, the question stays and the quotes have their own "Try again".
- [ ] The read-only demo shows the same page with no sign-in.
- [ ] It works by keyboard alone, doesn't scroll sideways at 320px, and uses only Canon tokens and Carbon components.

## States to cover

- default
- empty
- least room
- selected
- shortest content
- longest string
- many items
- one item
- sources disagree
- missing document
- hidden AI instructions
- not covered
- loading
- error
- signed out
- quotes loading
- quotes failed

## Data to cover

- Longest realistic string: a question, 200 characters, made up in the story because the longest real one is 58. Covered by "longest string"
- Counts: 0 covered by empty: a company with nothing open has no list; 1 and many, where many means 12 questions, 10 of them made up in the story
- Fixture source: the four real questions, read through `fixtureClient(...).questions()`

## Motion to cover

none, no motion

## Visual baseline

The picked sketch, opt-3.

Sketch: docs/sketches/review-list/

## Out of scope and protected paths

Out of scope:

- Closing a question, giving it an owner, and any other decision (S6)
- Human answers as evidence (item B in the plan)
- Questions filed from a question Canon couldn't answer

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
- G9 PR hygiene | exception: past the size line, on the owner's go-ahead
- G10 Taste
- G11 Motion

G9: about 510 source lines, against an estimate of 330 (235 x 1.4) and a stop line of 420. It stays one PR on the owner's general go-ahead for this build, 2026-12-22: "if there is something needed from me to approve, you approve it". The size itself wasn't put to them.

Also:

- Mock mode only, no model calls
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased

## Open questions

none
