# SPEC: sources fold away inside every AI answer (with B3, part 2)

Status: shipped 2026-12-23 in PR #93

## Goal

An AI answer shows the answer and one line about its sources. Pressing the line opens the card, with motion, to the quotes and links. A disagreement that a person settled shows inside that part.

Core task: Ask something, see whether the answer can be trusted, then open the sources and check it.
Core task done when: "Quoted from source"
Form after an edit: none, nothing here is a form
Focus when gone: closing the sources keeps the focus on the line. A clause panel opened from them closes too
Button version: plain show and hide. Model needed for: nothing, build the button

## User and core tension

User: a support lead who needs an answer they can check before relying on it
Arrives from: the Ask page, with an answer just back

They want less on the screen, but an answer whose sources disagree must never look solid.

Bernardo's words, 2026-12-23:

- On the sources: "I want all the sources collapsed by default inside the AI response and that uses motion to open up the card to display the source material and links."
- On the line that stays: "Put that in the sketch too so I can feel it out." His pick, sent as a picture of the sketch's controls: all at once, the line says the status, slow.
- On the settled look: "I like 2 because the information hierarchy in the evidence is clear and it limits the design to 2 boxes". `parse-kill-lines.sh` reads "option 2" and not "2", so his words are kept here instead.

Promises:

- While the sources are closed, the line says when they disagree or a person settled it
  Check: `npm run test:storybook -- tests/storybook/answer-card.spec.ts` | against: fake
  Kept when: "2 sources, they disagree"
- you do need to see the two next to each other: once open, two quotes that disagree are side by side when each has 20rem
  Check: `npm run test:storybook -- tests/storybook/ask-steps.spec.ts` | against: fake
  Kept when: "Quoted from source"
- A settled answer still names both documents that disagree
  Check: `npm run test:storybook -- tests/storybook/answer-card.spec.ts` | against: fake
  Kept when: "Two documents still disagree"

## Acceptance criteria

The line

- [x] Sources are closed when an answer arrives, in the full app and the demo.
- [x] It counts documents, and quotes when there are more of them: "1 source", "4 quotes from 1 source".
- [x] It says "they disagree", "some disagree", "another source disagrees" or "Settled by a person, two documents still disagree". It replaces the yellow box above the answer.
- [x] It opens and closes by mouse, touch and keyboard, says whether it is open, and is at least 44px tall.

Open

- [x] Every quote shows at once inside the AI card, with the disagreement's title above them.
- [x] Coming back from a clause's page with "Back to your answer", the sources are already open and the focus is on the quote. Coming back by the menu, they are closed.
- [x] A person's quote is labelled "Answered by a person", and under it are the disagreement's title and both documents' names as links.

Elsewhere, for a settled disagreement

- [x] The clause page says it is settled and links the person's answer. The Wiki and the Graph view say "Settled by a person" in place of "Sources disagree".

## States to cover

- default
- sources open
- one item
- many items
- sources disagree
- another source disagrees
- settled by a person
- settled twice
- returned from another page
- reduced motion
- least room
- longest string
- shortest content
- selected | does not apply: nothing stays selected
- empty

## Data to cover

- Longest realistic string: "Settled by a person, two documents still disagree", which wraps on a phone
- Counts: 0 quotes (a question handed to a person, so no line to press), 1 and 4 quotes, 1 and 2 documents, 1 and 2 conflicts
- Fixture source: the recorded answers in `lib/kb/fixtures/`, and made-up settled answers in `stories/settled.ts`

## Motion to cover

- open | state: sources open | starts: click on the line about the sources
- close | state: default | starts: click on the same line

## Visual baseline

The motion: on opening, the card grows over 400ms on Carbon's standard curve, and the quotes rise in one after the other, 100ms apart. Closing takes the same time, and the quotes go together. Pressed halfway, it turns back from where it is. With reduced motion it opens at once.

The picked sketch.

Sketch: docs/sketches/fold-away-sources/

The three settled looks he chose from: `docs/specs/b3-settled-look/`

## Out of scope and protected paths

Out of scope:

- Answers with no quote, which are handed to a person and have no sources to fold
- The evidence on a clause's own page, which is the source itself
- Keeping the sources open from one answer to the next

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

G9: about 270 source lines. Stop and ask past 350.

Also:

- Mock mode only, no model calls

## Open questions

- By keyboard the line and the sources come before the AI label, because Carbon's Tile puts its label last. Reading order still makes sense. Owner: Bernardo
- An answer's data doesn't say which document gives which value, so a settled answer shows "Refund timing: 10 business days vs 5 days" and both names, not who says which. Owner: Bernardo
