# SPEC: The rules Canon read become a company's pages

Gaps: 4, 4 answered
- Gap 1: Does this SPEC build both pull requests? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: no, rules into pages have their own SPEC and come first | Bernardo, 2026-12-24 10:12
- Gap 2: Comparing fails after more documents are added. Do the disagreements already found stay? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: yes, and the company says which documents weren't compared | Bernardo, 2026-12-24 10:12
- Gap 3: When does a rule hold that two documents state in the same words? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: from the earliest start to the latest end, with no end while any document still says it | Bernardo, 2026-12-24 10:12
- Gap 4: How are the questions in Review worded? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: "What is the rule on (title)?" for a disagreement, with the reason below it as Canon's reading, and "Can the line aimed at an AI in (file name) be removed?" for a planted line | Bernardo, 2026-12-24 10:12

Times are UTC. The owner gave that permission before a nap, after being told that open questions were coming. The full list was posted to them right after, with these picks, and they can change any of them.

## Goal

The rules and disagreements Canon finds in a person's documents become the same kind of pages the demo companies have, so Ask, the Wiki and Review work on them with no new code. This is the engine only: nothing on screen changes, and nothing calls it until `docs/specs/private-company.md`.

Core task: none, visual-only
Proof: `npx vitest run tests/engine/company.test.ts` makes pages from real files, runs Canon's lint on them, then asks a question, with a stand-in for the model
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes
Button version: code does all of it. Model needed for: nothing, build the button

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in

They want every rule in their documents to be findable, and must never get an answer that hides a disagreement or quotes last year's rule as today's. Where the two pull apart, truth wins.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/engine/company.test.ts` | against: fake
  Kept when: "shows both sides of a disagreement"

## Acceptance criteria

- [ ] Each rule becomes a page with its quote word for word, its document, and its start date: the rule's own, else the document's, else the day it was added. Rules are grouped by topic, and each topic is a policy in the Wiki.
- [ ] The same quote under the same topic in two documents is one page that cites both. It holds from the earliest start to the latest end, with no end while any document still says it.
- [ ] An older wording is kept with its last day, so a question about last year finds it. When its last day meets the newer rule's first, the two are versions of one page.
- [ ] Each disagreement becomes an open conflict and a question in Review, "What is the rule on (title)?", with Canon's reading under it, and an answer that touches it shows both sides.
- [ ] Lines aimed at an AI are filed as a question in Review and never as a rule: "Can the line aimed at an AI in (file name) be removed?"
- [ ] Words in a document can't create a page, a link or a field.
- [ ] The finished pages pass Canon's own lint with no errors.
- [ ] When comparing didn't happen, the pages are still made. When it happened before and then failed for newer documents, what was found stays.

## States to cover

Nothing visible: the pages are drawn by the Wiki, Ask and Review, which exist.

- rules only
- a disagreement
- an older wording that meets the newer rule, and one that doesn't
- a rule that is gone
- the same rule in two documents
- a line aimed at an AI
- never compared
- compared before, with newer documents added since
- empty
- longest string
- missing optional fields
- one item
- many items

## Data to cover

- Longest realistic string: titles that are the same after shortening, and ten documents of 80 rules
- Missing optional fields: a document with no date, a rule with no start date, a rule with no topic
- Counts: 0 rules, 1, and many
- Fixture source: Halden's files in `raw/` and the small dated pair in `tests/engine/fixtures/`, copied into a throwaway folder
- Model replies are written for the tests

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/documents/

## Out of scope and protected paths

Out of scope:

- Where a person's files live, reading them, spending and routes (`docs/specs/private-company.md`)
- Topic pages, which group rules across policies

`engine/` is locked, and this build must change it. The owner said "if you need anything approved you have my permission" on 2026-12-24 at 10:12 UTC. It is used for:

- `engine/company.ts` (new): rules and disagreements into pages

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
  G9: about 210 source lines (150 x 1.4). Stop and ask past 350.
- G10 Taste | exception: nothing on screen changes
- G11 Motion | exception: nothing on screen changes

Build-session artefacts the PR gate checks: the assumptions log, a passing test run in `.atelier/tests.json`, and a reviewed critique ending in a `Verdict:` line.

## Open questions

- none
