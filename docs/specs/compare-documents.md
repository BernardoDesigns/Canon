# SPEC: Canon compares the documents it read

Gaps: 10, 10 answered
- Gap 1: What makes an older rule gone, the model saying so or its silence? | answer: "yes to both", to the full list with this pick: the model must name it as gone, and code finds no copy of its quote in the newer version. Silence leaves it in force | Bernardo, 2026-12-24 08:47
- Gap 2: Can a rule be called gone when Canon left something out while reading the newer version? | answer: "yes to both", to the full list with this pick: no, and the result says so | Bernardo, 2026-12-24 08:47
- Gap 3: What must hold before code believes two documents are versions of one? | answer: "yes to both", to the full list with this pick: the model names the pair, and both hold at least one rule with the same quote | Bernardo, 2026-12-24 08:47
- Gap 4: What if the model's words pick a side? | answer: "yes to both", to the full list with this pick: code builds the title from the rules' own titles. The reason stays the model's, marked as Canon's reading, and code can't guarantee its wording | Bernardo, 2026-12-24 08:47
- Gap 5: What if a date is missing, or both are the same? | answer: "yes to both", to the full list with this pick: they are compared like any two documents, and nothing is retired | Bernardo, 2026-12-24 08:47
- Gap 6: What happens to a rule that is the same in both versions? | answer: "yes to both", to the full list with this pick: both copies stay, and a disagreement names only the newest | Bernardo, 2026-12-24 08:47
- Gap 7: When does an older wording end? | answer: "yes to both", to the full list with this pick: the day before the newer rule starts, or before the newer document's date when that rule has none. The earliest start counts, and an end before the start means it never took effect | Bernardo, 2026-12-24 08:47
- Gap 8: What about three or more versions? | answer: "yes to both", to the full list with this pick: a chain by date, each compared with the next newer one | Bernardo, 2026-12-24 08:47
- Gap 9: Can a rule with an end date still ahead be part of a disagreement? | answer: "yes to both", to the full list with this pick: no. Only that rule is taken out, and the rest stays if it still disagrees | Bernardo, 2026-12-24 08:47
- Gap 10: What reason is given when there was nothing to compare? | answer: "yes to both", to the full list with this pick: `too-few`, which isn't a failure | Bernardo, 2026-12-24 08:47

Times are UTC. "yes to both" answered two questions: are the 10 picks and the checklist okay, and can the locked `engine/` folder change for it.

## Goal

When someone adds more than one document, Canon finds where they disagree, and which rules are last year's wording of a rule that has changed. It never says which side is right. This is the engine only: nothing on screen changes, and no page or route uses it yet.

Core task: none, visual-only
Proof: `npx vitest run tests/engine/compare.test.ts` checks replies written for the tests against rules read from real files, with a stand-in for the model
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes
Button version: a person reads every document side by side and writes down where they differ. Model needed for: noticing that two differently worded rules are about the same thing

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in

They want to be told where their documents disagree, and must never be told that they do when they don't, or have Canon pick a side. Where the two pull apart, truth wins: code checks everything the model points at, and drops what doesn't hold.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/engine/compare.test.ts` | against: fake
  Kept when: "keeps only disagreements between rules that were read"

## Acceptance criteria

One last call

- [ ] With two or more documents that gave rules, one model call compares them. With fewer, there is no call, nothing is spent, and the reason is `too-few`.
- [ ] The call sees each document's name and date, and each kept rule's title, topic, quote and start date. It never sees the rest of a document.
- [ ] The model points at rules by number. Code drops anything that names a rule that doesn't exist, and the result says how many were dropped.

Where documents disagree

- [ ] A disagreement names two or more rules, from at least two documents, and one of Canon's three kinds: `contradiction`, `superseded` or `two-views`. Any other kind counts as `contradiction`, the one Canon uses when it isn't sure.
- [ ] Rules with the same quote never disagree. The same set of rules is listed once.
- [ ] Its title comes from the rules' own titles, at most 80 characters. Its one-line reason is the model's, at most 200, and is marked as Canon's reading. Longer ones are cut at a word.
- [ ] The result has no field for a winner, and the model is told never to name one or blend the two. Code can't guarantee the wording of the reason.

Last year's version

- [ ] Two documents are versions of one when the model says so and they share at least one rule word for word. When both state a full date, the later one is the newer version. Code orders them by date, never the model. With a date missing, or the same date twice, they are compared like any two documents, and nothing ends.
- [ ] A rule whose wording changed is an older wording, not a disagreement. It ends the day before the newer rule starts, or before the newer document's date when that rule has none, so a question about last year still finds it. When one rule became several, the earliest start counts.
- [ ] A rule the model names as gone, with no copy in the newer version, ends the day before that version's date. When the newer version wasn't read in full (rules were left out, or pages are pictures) no rule is called gone, and the result says so. The result lists these apart, so a person can see what is gone.
- [ ] A rule that is the same in several versions follows its newest copy, and a disagreement names only that copy. Three or more versions form a chain by date.
- [ ] A rule that was given an end date, even one still ahead, is taken out of a disagreement. The rest stays if two documents still disagree.

When comparing fails

- [ ] The rules already read are kept, and the result says they weren't compared and why: `budget`, `failed` or `not-read`, as when reading a document.

Cost

- [ ] It uses the pinned model at low effort. A reply is at most 4,000 tokens, thinking included, and is given up after 2 minutes.
- [ ] Budget, the one retry and lost calls work exactly as when reading a document, by the same code.
- [ ] The worst case can be asked for before the call, so the 50¢ cap (3b-3) can use it.
- [ ] With no key, in tests and in Storybook, a stand-in replies that nothing disagrees, and nothing is spent.
- [ ] Asking questions and reading one document work exactly as before.

## States to cover

Nothing visible: the engine compares here, and the Documents page draws it in a later ticket.

- compared, with a disagreement
- compared, nothing disagrees
- an older version, with changed rules and rules that are gone
- one document, not compared
- empty
- some of the model's findings dropped
- not compared: budget
- not compared: failed
- not compared: not read
- longest string
- missing optional fields
- one item
- many items
- pending | not applicable until 3b-5: nothing visible before the Documents page
- failed
- low confidence | not applicable until 3b-5: nothing visible before the Documents page
- overridden | not applicable until 3b-5: nothing visible before the Documents page
- out of scope | not applicable until 3b-5: nothing visible before the Documents page
- answers with actions | not applicable until 3b-5: nothing visible before the Documents page

## Data to cover

- Longest realistic string: ten documents of 80 rules each, to check the worst case cost and that nothing is cut
- Missing optional fields: a document with no date, and a rule with no start date
- Counts: 0 disagreements, 1, and many
- Fixture source: Halden's terms of service and shipping page, which give two refund times, and a small pair of dated Markdown files in `tests/engine/fixtures/`, the second a newer version of the first
- Model replies are written for the tests, so they prove the checks around the model and not how well it compares. That is seen for the first time in the one paid run for the six samples, asked for first

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/documents/

## Out of scope and protected paths

3b-3 and 3b-5 are the third and fifth pieces of Phase 3b in the plan: one private company per person, and the Documents page.

Out of scope:

- Writing disagreements and older wordings into a company's wiki pages (3b-3)
- What a person sees, and settling a disagreement in Review (3b-5)
- Disagreements inside one document
- The six gym samples and any paid run

`engine/` is locked, and this build must change it. The owner said "yes to both" on 2026-12-24 at 08:47 UTC, for:

- `engine/compare.ts` (new): the call, its checks and its stand-in
- `engine/read.ts`: share the budgeted call, and give a reading the document's own date
- `engine/models/config.ts`: this call's two limits

Protected paths:

- `auth/`
- `app/api/`
- `lib/kb/`
- `raw/`
- `payments/`
- `lib/shared/`

## Definition of done

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility | exception: nothing on screen changes
- G6 Visual | exception: nothing on screen changes
- G7 Lane
- G8 Readability
- G9 PR hygiene
  G9: about 280 source lines (200 x 1.4). Stop and ask past 350.
- G10 Taste | exception: nothing on screen changes
- G11 Motion | exception: nothing on screen changes

Build-session artefacts the PR gate checks: the assumptions log, a passing test run in `.atelier/tests.json`, and a reviewed critique ending in a `Verdict:` line.

## Open questions

- How well does the model tell a disagreement from two rules about different things? Owner: Bernardo, with the one paid run for the samples
