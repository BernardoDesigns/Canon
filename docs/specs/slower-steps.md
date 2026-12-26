# SPEC: Slower steps, and a closed card after them

Gaps:
- Gap 1: What shows for a recorded question, asked by someone at the daily limit? | answer: "Yes, merge when green", to a card with this pick: one "Asking…" line and no steps, because none happen | Bernardo, 2026-12-26 12:46
- Gap 2: What mark does "No rule matched" get? | answer: "Yes, merge when green", to a card with this pick: it keeps spinning until a person gets the question, because a check would look like success | Bernardo, 2026-12-26 12:46
- Gap 3: How does a spinner become a check? | answer: "Yes, merge when green", to a card with this pick: at once, as in the sketch | Bernardo, 2026-12-26 12:46
- Gap 4: Where do the spinners go, and how slow? | answer: "On each step" at 12:20, changed at 12:48 to "I like the spinner on each rule becasue it shows how the AI can work asynchronously" and "and the calm setting felt right" | Bernardo, 2026-12-26 12:49

Replaces: docs/specs/live-demo.md, only its lines on how long a step stays and on the quoted rules starting open

## Goal

Someone who asks a question sees every rule Canon picked spin while it is read and then get a check, slowly enough to take in. The answer then arrives with its sources closed. The owner's words, 2026-12-26: "showing the AI work is too fast.. in the sketch there was a spinner on each row for a short amount of time that was a good signal of AI working, I want that even if its decorative because its a good trust building moment", and "making the default AI Answer card closed like in the screenshot".

Core task: Ask a question, watch Canon find the answer, then open its source.
Core task done when: "Quoted from source"
Form after an edit: none, this build changes nothing about the question box
Focus when gone: none, the steps take no focus and the question keeps it, as today
Button version: the recorded demo. Model needed for: answering a question nobody wrote down before

## User and core tension

User: someone with a link and two minutes, such as a person hiring a designer, who types a question to test Canon
Arrives from: Ask, having just pressed Ask, not signed in

They want the answer soon, and they trust it more when they saw the work. A pause may be for show, but the words and numbers in it may not.

Promises:

- it shows only what Canon really does: every step, number and rule comes from the run. Only two things are for show: how long a step stays, and which rule gets its check first
  Check: `npx vitest run tests/app/watch.test.ts` | against: fake
  Kept when: "Searching 1,039 rules"

## Acceptance criteria

The rules

- [ ] One line says the step Canon is on, with Carbon's spinner, as today: "Asking…" before the first.
- [ ] The rules Canon picked come in under it 110 ms apart, as today. Each has Carbon's spinner before its title.
- [ ] They all spin at once, because Canon reads them all at once. Once it reads, each gets a green check in place of its spinner, in no order, between 0.7 and 3.5 seconds in. No rule has a check before Canon started to read.
- [ ] When an answer fails its check and is written again, the rules keep their checks.
- [ ] When Canon stops before it reads, the rules never get a check.
- [ ] After 10 seconds the line says "Still working", as today, unless it has news.
- [ ] A screen reader hears each step once and then the answer, as today. It doesn't hear the spinners or the checks.
- [ ] For someone who asked for less motion, the rules' spinners stand still and only the one beside the step turns. The checks still come.
- [ ] Someone who comes back to a question that is still out while Canon reads finds the rules checked, and nothing comes in again. Back before that, the checks come as they would have.

The time

- [ ] Search, pick and check each stay at least 1.2 seconds. Read and write stays at least 3.6 seconds. With an AI that takes 3 to 5 seconds, an answer shows after about 7.
- [ ] A finished answer is never held back by more than 4.8 seconds in all. What is left to show shares that time.
- [ ] A failure doesn't wait, as today.

The answer

- [ ] The sources of an answer start closed, also after someone watched Canon work. The line that opens them still says when they disagree.
- [ ] The rules fold away under the answer, in 400 ms. All eight rules fold, the quoted one too, because it is now inside the closed sources.
- [ ] "39 rules searched, 8 read, 1 quoted" stays under the answer, as today.
- [ ] Coming back from a rule's own page, the sources are open, as today.
- [ ] The public demo and the full app both do all of this, because they share the page.

Words on the screen:

- every step | line: as today, word for word
- still working | line: as today
- failed | message: as today
- empty | no words: a question was just asked, so there is always a line

## States to cover

- default
- empty | does not apply: a question was just asked
- least room
- selected | does not apply: nothing here is picked from a set
- shortest content
- pending
- searching
- picking
- writing
- checking
- writing again
- no rule matched
- still working
- failed
- low confidence
- overridden | does not apply: a visitor can't change an answer
- out of scope
- answers with actions | does not apply: an answer has quotes to open and nothing to do
- answered with one quote
- answered, sources disagree
- handed to a person
- reduced motion

## Data to cover

- eight rules, and eight long ones on a phone
- one rule picked
- a question of 1,000 characters
- Fixture source: the recorded answers in lib/kb/fixtures/

## Motion to cover

- rule-read | state: writing | starts: response written after click on Ask
- fold | state: default | starts: response answered after click on Ask

## Visual baseline

none, the spinners are new. The closed card is the owner's screenshot of 2026-12-26.

Sketch: `docs/sketches/slower-steps/`

## Out of scope and protected paths

Out of scope:

- what the server sends, and when
- the recorded demo, whose answers show no steps

Protected paths, none touched: `engine/`, `app/api/`, `lib/kb/`, `auth/`, `raw/`

## Definition of done

One pull request, under 150 source lines.

- G1 System fidelity, G2 Types, G3 Lint/format, G4 Tests, G5 Accessibility, G6 Visual, G7 Lane, G8 Readability, G9 PR hygiene, G10 Taste, G11 Motion

## Open questions

none
