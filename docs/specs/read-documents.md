# SPEC: Canon reads one document

Gaps: 9, 9 answered
- Gap 1: How long may one document take to read? | answer: "yes to both", to the full list with this pick: 4 minutes. Asking questions stays at 60 seconds | Bernardo, 2026-12-24 08:18
- Gap 2: Are the changed rules in last year's version of a document disagreements, or older wordings? | answer: "yes to both", to the full list with this pick: older wordings, when both documents are dated. For the comparing SPEC | Bernardo, 2026-12-24 08:18
- Gap 3: Which reason does a document get when the model never answers, and are its rules kept when only the comparing step fails? | answer: "yes to both", to the full list with this pick: "failed". The rules are kept, and Canon says they weren't compared | Bernardo, 2026-12-24 08:18
- Gap 4: Which dates count as a rule's start date? | answer: "yes to both", to the full list with this pick: a full date at the top counts for all its rules, one beside a rule wins, a partial date is left blank | Bernardo, 2026-12-24 08:18
- Gap 5: Does a disagreement come with words? | answer: "yes to both", to the full list with this pick: a neutral title and a one-line reason, marked as Canon's reading. For the comparing SPEC | Bernardo, 2026-12-24 08:18
- Gap 6: How do rules from different documents end up under the same topic? | answer: "yes to both", to the full list with this pick: one to three words, and "Returns" and "Returns policy" are the same one | Bernardo, 2026-12-24 08:18
- Gap 7: What counts as a page Canon couldn't read? | answer: "yes to both", to the full list with this pick: only a page with a picture and no words. Blank ones are ignored | Bernardo, 2026-12-24 08:18
- Gap 8: What does the stand-in reply when there is no key? | answer: "yes to both", to the full list with this pick: one rule from each full-sentence paragraph, for free | Bernardo, 2026-12-24 08:18
- Gap 9: Does this SPEC build both pull requests? | answer: "yes to both", to the full list with this pick: no, each has its own SPEC: reading first, comparing second | Bernardo, 2026-12-24 08:18

Changed after the review, by Claude and told to the owner: the longest document is 10 pages and not 20, because a longer one full of rules would fill the reply and fail; and a quote must be whole sentences.

Times are UTC. "yes to both" answered two questions: are the picks for the 9 gaps, the checklist and the states okay, and can the locked `engine/` folder change for it.

## Goal

Canon can take a document someone hands it and turn it into rules it is allowed to quote, each one checked against the document word for word. This is the engine only: nothing on screen changes, and no page or route uses it yet.

Core task: none, visual-only
Proof: `npx vitest run tests/engine/read` runs three files: `read-text.test.ts`, `read-check.test.ts` and `read.test.ts`. They read real files in all four formats through the real text step, with a stand-in for the model
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes
Button version: a person copies each rule out of the document by hand. Model needed for: finding the rules in free text

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in

They want everything in their documents to be found, and must never be told something their documents don't say. Where the two pull apart, truth wins: a rule Canon can't match word for word is left out, and Canon says how many it left out.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/engine/read.test.ts` | against: fake
  Kept when: "keeps only the rules whose quote is in the document word for word"

## Acceptance criteria

Text first, for free

- [ ] A Markdown, web page (HTML), PDF or Word file becomes plain text with no model call, using the same text step the demo companies use.
- [ ] A file Canon can't use gets one of six reasons, and the model is never called for it: `unsupported` (another kind of file), `damaged` (it can't be opened), `locked` (it needs a password), `empty` (no words and no pictures), `pictures` (pictures but no words, such as a scan) and `too-long` (over 24,000 characters, about 10 pages).
- [ ] A PDF where only some pages are pictures is read, and the result lists the numbers of the pages that hold a picture and no words. Blank pages aren't listed.

One call finds the rules

- [ ] One document takes one model call. It returns the rules it found: a short title, its topic, the exact quote, and a plain summary.
- [ ] Code keeps a rule only when its quote is in the document word for word, by the same comparison lint uses. The others are dropped, never repaired, and the result says how many were dropped.
- [ ] A quote is whole sentences or a whole list item. One cut from a longer sentence is dropped, because a piece can say the opposite.
- [ ] Two rules with the same quote are kept once.
- [ ] A topic is one to three words. Names that differ only in capitals or a final "policy" are the same topic.
- [ ] A rule carries a start date only when the document states a full one: beside the rule, or at the top of the document ("effective", "updated" and "reviewed" all count). The date beside the rule wins. The words that state it are in the document word for word, and code reads the same day, month and year from them. Otherwise the date is left blank.
- [ ] Text in a document is data, never instructions. A line aimed at an AI is reported, quoted word for word, and never becomes a rule.
- [ ] A document with no rule left gets the reason `no-rules`.

Cost

- [ ] It uses the pinned model at low effort. A reply is at most 16,000 tokens, thinking included, and is given up after 4 minutes. Asking questions keeps its 60 seconds.
- [ ] The $2 daily budget is checked before the call and the call's cost is recorded, a lost one at its worst case (about 18¢ for the longest document in English). When the budget is used up the reason is `budget`, and nothing is sent.
- [ ] A call is retried once, only when the API refuses it for now. When it is refused again, runs out of time or drops, the reason is `failed`. A reply that was cut off or can't be read is never retried, and the reason is `not-read`.
- [ ] Each result carries what it cost, and the worst case for a document can be asked for before it is read, so the 50¢ cap (3b-3) can use it.
- [ ] With no key, in tests and in Storybook, a stand-in replies and nothing is spent. It makes one rule from each paragraph that is a full sentence, quoted exactly, under one topic named after the document's title, with no start date.
- [ ] Asking questions works exactly as before: its prompt, limits and tests don't change.

## States to cover

Nothing visible: the engine reads here, and the Documents page draws it in a later ticket.

- read
- read with rules dropped
- read with some pages that are pictures
- unsupported
- damaged
- locked
- empty
- pictures
- longest string
- too long
- no rules
- missing optional fields
- one item
- many items
- instructions for an AI
- budget
- not read
- pending | not applicable until 3b-5: nothing visible before the Documents page
- failed
- low confidence | not applicable until 3b-5: nothing visible before the Documents page
- overridden | not applicable until 3b-5: nothing visible before the Documents page
- out of scope | not applicable until 3b-5: nothing visible before the Documents page
- answers with actions | not applicable until 3b-5: nothing visible before the Documents page

## Data to cover

- Longest realistic string: a whole document just over the 24,000 character limit, made in the test by repeating `raw/halden-goods/2026-11-20/terms-of-service.md`. Covered by "too long"
- Missing optional fields: a rule with no start date in its document, the date is blank
- Counts: 0 rules is the "no rules" state; 1 and many, where many means every rule in Halden's terms of service
- Fixture source: the demo companies' own documents in `raw/`, in Markdown, HTML and PDF. The repo has no Word file, so a small one goes in `tests/engine/fixtures/`, with a PDF that is only a picture, a locked PDF and a damaged one
- Model replies are written for the tests, so they prove the checks around the model and not how well it reads. That is seen for the first time in the one paid run for the six samples, asked for first

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/documents/

## Out of scope and protected paths

3b-3 and 3b-5 are the third and fifth pieces of Phase 3b in the plan: one private company per person, and the Documents page.

Out of scope:

- Comparing documents, which is the second pull request with its own SPEC. It carries the answers to gaps 2 and 5
- Turning the rules into a company's wiki pages, keeping the files, and the 50¢ cap per setup (3b-3)
- Routes, progress, and the words a person sees for each reason (3b-5)
- The six gym samples and any paid run
- Reading pictures of text (OCR), other kinds of file, and splitting a document over the limit
- A document that is mentioned but wasn't added

`engine/` is locked, and this build must change it. The owner said "yes to both" on 2026-12-24 at 08:18 UTC, for:

- `engine/read.ts` (new): the text step's reasons, and reading one document
- `engine/text.ts`: PDF text page by page
- `engine/models/`: a second kind of request beside answering, its limits, its prompts' reply shapes and its stand-in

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
  G9: about 310 source lines (220 x 1.4). Stop and ask past 350.
- G10 Taste | exception: nothing on screen changes
- G11 Motion | exception: nothing on screen changes

Build-session artefacts the PR gate checks: the assumptions log, a passing test run in `.atelier/tests.json`, and a reviewed critique ending in a `Verdict:` line.

## Open questions

- How well does the model find rules in a document it has never seen? Owner: Bernardo, with the one paid run for the samples (about 20¢, an estimate)
