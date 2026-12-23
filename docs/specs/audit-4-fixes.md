# SPEC: what the review of PRs 79 to 97 found

Status: built 2026-12-23. Bernardo's yes to unlock `engine/` and `lib/kb/` for this one pull request: "Fix all of them", on the card "Unlock Canon's engine to fix what the review found?"

## Goal

A person's saved answer always reaches the documents and is quoted for exactly the days it held, lint accepts nothing else as their words, and an old eval run keeps the score its own rules gave it.

Core task: none, visual-only
Proof: `npx vitest run tests/engine tests/api/clauses.test.ts`, each new test failed before its fix
Form after an edit: stays filled in, "Save the decision" can be pressed again
Focus when gone: none, nothing goes that didn't before

## User and core tension

User: whoever settles a question in Review, and whoever reads an answer that quotes them
Arrives from: Review, and an answer on Ask

Lint has to catch every invented or outdated answer, and must never fail an honest one: an answer may name its own end, and one taken back may be given again.

## Acceptance criteria

- [x] Saving an answer, closing the question, then saving the same words again makes a new answer file. Saving the same words twice in a row still doesn't.
- [x] A clause that quotes an answer file is checked against the person's words only, not the question or Canon's own line.
- [x] When an answer is taken back, its clause must end the day before, for a gap or a missing document as for a conflict. Lint names the day. An earlier end is a warning.
- [x] The same holds for an answer replaced by another. Only a person can read whether an answer names its own days, so a start or an end that could be right for that reason is a warning, and one that can't be is an error.
- [x] A clause quotes one answer, no two versions hold on the same day, and an answer never settles a conflict where both sides can be right.
- [x] A document's clause that also cites an answer never has to end when the answer does.
- [x] A source path has to be spelled the way the disk has it.
- [x] An answer taken back and given again days later passes lint as two versions, with no answer in force between them.
- [x] A file named like an answer fails lint anywhere in the company's `raw/`, in any letter case or format, unless a person saved it.
- [x] Lint warns when an answer that holds isn't in `raw/` yet.
- [x] Every saved live eval run says what each question should have done under the rules of its own day, and a test keeps it so.
- [x] A clause in two conflicts shows the one nobody settled.
- [x] When no reply from Canon says so, a failed save says the decision "may not have been saved", and that saving again is safe.
- [x] No model call, no prompt change, no change to `raw/` or `wiki/`.

## States to cover

- a reply that was lost
- default
- longest string
- least room
- selected | does not apply: nothing can be selected
- shortest content
- empty | does not apply: a failure always says why

## Data to cover

- Longest realistic string: the lost reply's message, read at 320px in the Review stories
- Fixture source: `lib/kb/fixtures/`, rebuilt here from the real runs and wiki

## Motion to cover

none, no motion

## Visual baseline

One notice changes its words. Nothing else on screen is new.

Sketch: none, only a message's words change

## Out of scope and protected paths

- For a day before December 23, one eval question can be given one side of the refund conflict only. Its fix changes what the model reads, so it needs a paid run and its own yes
- Changed on the yes above: `engine/answers.ts`, `engine/lint.ts`, `lib/kb/clause.ts`, `lib/kb/fixtures/`. The lock was never lifted in the file, so nothing had to be put back

## Definition of done

Every new test failed before its fix, all tests pass, and a Critic has read the code.

## Open questions

none
