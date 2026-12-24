# SPEC: S8 why one question passed or failed

Status: shipped 2026-12-23, PRs #104 and #105

## Goal

Someone looking at an eval run can open any question and read, in one sentence, why it passed or failed. Everything behind that sentence is one tap away. Today the list says what happened, but not which half went wrong: the search, or the answer.

Core task: Find out why Canon got the rug question wrong, and see the rule it should have used.
Core task done when: "Canon never found the rule that answers this, so it handed off to a person." + "We don't offer direct exchanges."
Form after an edit: none, nothing here is a form
Focus when gone: a question's row and "Every question" go when the view changes, focus lands on the new view's title
Button version: a page of saved results. Model needed for: nothing, build the button

## User and core tension

User: whoever changed a document, a rule or the engine, checking that nothing broke
Arrives from: a question in the "Every question" list on the Evals page

They want the reason at a glance, but a short reason can blame the wrong half. A search miss and an answer miss need different fixes.

Promises:

- "its the simplest and still gives you a path to dig deeper"
  Check: `npx playwright test tests/storybook/eval-question.spec.ts -g "evidence"` | against: fake
  Kept when: "See the evidence"
- "we need more than a red x icon tho.. its ambiguous"
  Check: `npx playwright test tests/storybook/eval-question.spec.ts -g "verdict"` | against: fake
  Kept when: "Failed this test" + "Passed this test"

## Acceptance criteria

### The page

- [ ] Each row in "Every question" is a link that opens that question. "Every question" at the top goes back to the same run's list.
- [ ] The page shows, in this order: the question, its "As of" day when that differs from most of the run, the verdict, one large sentence with the reason, one closed line that says "See the evidence", and one quiet history line.
- [ ] The verdict is always an icon with words beside it, "Failed this test" or "Passed this test". It is never an icon alone and never color alone.
- [ ] The large sentence comes from the table below. The first line that fits wins, and it never says the search or the answer went wrong unless the saved run shows it.
- [ ] "See the evidence" opens in place at the speed of the answer card's sources (400ms, and at once under reduced motion): the rule it needed, what Canon answered (or why it handed off, in its own words), what it quoted, and the rules it read. A part with nothing in it is left out, except that a run that read no rules says so.
- [ ] On a failed question, the evidence opens with what the test objected to, in plain words made from the saved run, such as: The answer left out "1 hour". It is left out where the large sentence or the reason for the handoff already says it, and a passed question never shows it. A failure Canon doesn't know gets a plain line, never the engine's own text. (Added after the page shipped, 2026-12-23. The owner was asked "should the evidence also show what the test objected to?" and answered "Yes".)
- [ ] The last line of the evidence is quiet and says what the quote check found, the tokens in and out, and the cost.
- [ ] The history line counts the live runs up to this one that asked the same question: "Wrong in all 10 runs so far."
- [ ] On an older run, the rule is titled "The rule it needs today", because the test may have changed since.
- [ ] Each question has its own address, so Back, reload and sharing work. An address for a question that isn't in the run opens the list.
- [ ] Loading shows a skeleton. A failure says why, with "Try again" or a sign-in. The read-only demo shows the same page with no sign-in.
- [ ] It works by keyboard alone, doesn't scroll sideways at 320px, and uses only Canon tokens and Carbon components.

### The sentences

"The rule" means the rule the test names. It counts as found when it is among the rules the model was given. When a test needs every rule it names, all of them have to be there.

| # | When | The sentence |
|---|---|---|
| 1 | It quoted another company's document | Canon quoted another company's document. |
| 2 | The model sent nothing usable | The model didn't send a usable reply, so Canon handed off to a person. |
| 3 | Passed, and it should hand off | The documents don't cover this, so Canon handed off to a person, as it should. |
| 4 | Passed by handing off, and either was fine | Canon handed off to a person. An answer would have been fine too. |
| 5 | Passed, and quoted the rule | Canon found the right rule and answered from it. |
| 6 | Passed any other way | Canon's answer passed this test. |
| 7 | Answered when it should hand off | The documents don't cover this, but Canon answered anyway. |
| 8 | Failed, and the test names no rule | Canon answered, but what it said didn't pass this test. |
| 9 | Failed, and the rule wasn't in force on the day asked about | This test has changed since the run, so Canon can't tell what went wrong. |
| 10 | Never found the rule, handed off | Canon never found the rule that answers this, so it handed off to a person. |
| 11 | Never found the rule, answered | Canon never found the rule that answers this, and answered from other rules. |
| 12 | Found only some of the rules it needed | Canon found only some of the rules that answer this. |
| 13 | Found the rule, handed off after the quote check failed | Canon had the right rule, but couldn't back its answer with an exact quote, so it handed off to a person. |
| 14 | Found the rule, handed off when it should answer | Canon had the right rule in front of it, and still handed off to a person. |
| 15 | Found the rule, answered without quoting it | Canon had the right rule in front of it, but answered from other rules. |
| 16 | Found and quoted the rule, and still failed | Canon had the right rule and quoted it, but the answer didn't pass this test. |

A failed handoff that fits no line reads like line 8, starting "Canon handed off to a person".

A question the daily budget stopped reads the same way, not as line 2, because the model may never have been asked. The evidence gives the reason in Canon's own words. (Added after the review of the page, 2026-12-23.)

### The two parts

**S8a, the data and the shared fold.** Locked path: `lib/kb/`, fixtures included. Not `engine/` and not `app/api/`.

- [ ] Each question in a run comes with the rule its test names (title and exact words), whether that rule was in force on the day asked about, found and quoted, the titles of the rules it read, and how it went in earlier runs.
- [ ] A rule is matched by its document and its exact words. Each one matches exactly one clause, and a test fails if that stops being true.
- [ ] Every result in every saved live run gets one sentence, and a test pins the count for each line of the table.
- [ ] The fold on the answer card's sources becomes one shared component. The answer card looks and moves as it does today.

**S8b, the page.** No locked paths.

## States to cover

- default
- failed, never found the rule and handed off
- failed, never found the rule and answered
- failed, had the rule and handed off
- failed, quoted the rule
- failed, no rule named
- failed, should have handed off
- failed, another company's document
- failed, no usable reply
- passed, answered
- passed, handed off
- evidence open
- an older run
- first run with this question
- question not in the run
- loading
- error
- signed out
- longest string
- one item
- many items
- empty
- least room
- selected | does not apply: nothing on the page can be selected
- shortest content

## Data to cover

- Longest realistic string: the longest question and the longest handoff reason in the saved runs, both at 320px
- Counts: 0, 1 and 8 rules read, 1 and 2 rules needed, 0 and 5 quotes, 1 and 10 runs of history
- Awkward cases: a rule that arrived after the run, a test that names no rule, and three answers in Halden's first run that quoted the right rule and still failed
- Fixture source: the saved live runs in `evals/`. Four cases have never happened and are made up in the stories, each marked as made up: another company's document, no usable reply, only some of the rules found, and a failed quote check

## Motion to cover

- open-evidence | state: evidence open | starts: click on See the evidence

## Visual baseline

The picked sketch, option C, one sentence. It was hand-built with Carbon's look and not from the real components.

Sketch: docs/sketches/eval-question/

## Out of scope and protected paths

Out of scope:

- How the search ranked the rules: match share, and whether a policy pulled a rule in. Runs don't save it, and saving it means a change to `engine/` and a new paid run
- Fixing the two search misses, the rug and the phishing question
- Comparing two runs of one question
- Opening a rule's own page from the evidence

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
- `raw/`
- `lib/kb/`, except S8a's changes to `server.ts`, `types.ts`, a new `trace.ts` and `fixtures/` (its builder, its client and the two generated files), on the owner's yes of 2026-12-23. S8b changes nothing there

## Definition of done

- No model calls and no paid run. Everything comes from runs already saved
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased, and the lock on `lib/kb/` is back in the same pull request

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene
  G9: about 295 source lines (210 x 1.4). Stop and ask past 350.
  Split: PR 1 the data and the shared fold, about 265 (190 x 1.4); PR 2 the page itself, about 295 (210 x 1.4)
  Riskiest slice: the data and the shared fold. Why riskiest: a wrong match between rule and run would blame the wrong half
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

none. On 2026-12-23 the owner answered "yes to both": this SPEC, and unlocking the `lib/kb/` files named above for S8a. The line with tokens and cost was asked about and not answered, so it stays as written.
