# SPEC: S7 the eval score

Status: shipped 2026-12-23, PRs #95 and #96

## Goal

Someone who changed a document, a rule or the engine can see one score for a company, how it has moved run by run, and every question behind it. The Evals page replaces its "coming soon" state.

Core task: Find out whether the latest run is better or worse than the one before, and which question is still wrong.
Core task done when: "Same as the run before" + "Can I swap my rug for a different size?"
Form after an edit: none, nothing here is a form
Focus when gone: "See every question", a run's link and "Back to the score" go when the view changes, focus lands on the new view's title
Button version: a page of saved numbers. Model needed for: nothing, build the button

## User and core tension

User: whoever changed a document, a rule or the engine, checking that nothing broke
Arrives from: Evals in the side nav

They want one number to trust, but one number can hide a question that got worse.

## Acceptance criteria

### The score

- **Answered right:** of the questions Canon should answer, the percent that passed.
- **Missed handoffs:** of the questions Canon should hand off, the percent it answered instead. This is the plan's leak rate, renamed so it isn't mixed up with the leak test.
- **Score:** answered right minus missed handoffs, each rounded first so the sum on the page adds up. It can go below zero.
- Questions that accept either outcome are listed but sit outside the score.
- Only live runs count. The stand-in model used in mock mode can't choose to hand off, so a mock run can't measure missed handoffs.

### The two parts

**S7a, the data and the questions.** Locked paths: `engine/` and `lib/kb/`, fixtures included.

- [x] Each result says what its question should have done: answer, hand off, or either. New runs save it. For older runs it is read from today's question set.
- [x] The list of runs gives each live run's score, both of its parts, how many questions are new since the run before, and how far the score moved.
- [x] How far it moved compares only the questions both runs asked, so adding questions never looks like progress or a slip.
- [x] Each company has about as many questions to hand off as to answer: about 19 more each. Some are absurd or rest on something false, tagged `false-premise`. That tag is tracked and never fails a run.
- [x] One paid live run per company on the new set, so the history starts from a fair score.
- [x] The read-only demo keeps the runs it was recorded from, so a new eval run doesn't change it. `npm run demo:build -- --latest` moves it on.

**S7b, the page.** No locked paths.

- [x] The page leads with the latest run's score, then how it moved since the run before, then the two parts.
- [x] Every live run is listed with its date, bar and score, oldest first. Opening one shows that run's own score and questions, with a way back to the latest.
- [x] A run whose question set grew says how many questions are new from there.
- [x] "See every question" lists all of that run's questions, wrong ones first, each with what happened in plain words, and its date when it was asked about another day.
- [x] A lower score is marked with an icon and words, never color alone.
- [x] If any answer used another company's documents, that is said above the score. Otherwise one quiet line says none did.
- [x] Each view has its own address, so Back, reload and sharing work.
- [x] A loading page shows a skeleton. A failed one says why, with "Try again" or a sign-in. A company with no live runs gets the full empty state.
- [x] The read-only demo shows the same page with no sign-in.
- [x] It works by keyboard alone, doesn't scroll sideways at 320px, and uses only Canon tokens and Carbon components.

## States to cover

- default
- score went up
- score went down
- same score
- first run only
- new questions
- an older run open
- another company's documents used
- every question
- empty
- loading
- error
- signed out
- longest string
- one item
- many items
- least room
- selected
- shortest content

## Data to cover

- Longest realistic string: a run's row with "19 new questions from here" under its bar, and the longest question in the set, both at 320px
- Counts: 1 run and 8 runs, 0 and 19 new questions, 0 and 1 wrong answers
- Awkward numbers: a score that falls, one that stays the same, and mock runs, which get no score
- Fixture source: the saved runs in `evals/`, and made-up ones in the Evals stories

## Motion to cover

none, no motion

## Visual baseline

The picked sketch, option B: one score, then every run as a bar. It was hand-built with Carbon's look and not from the real components.

Sketch: docs/sketches/eval-scorecard/

## Out of scope and protected paths

- Opening one question to see its answer, quotes and trace (S8)
- Picking any two runs to compare
- Starting a run from the page
- Claude against a local model (v2)

## Definition of done

- The page is built and tested in mock mode. The only model calls are S7a's two live runs, each with its own yes
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased

## Open questions

none. The owner said yes to the list, the unlock and the two live runs on 2026-12-23. The runs cost $0.28 together.
