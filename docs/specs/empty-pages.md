# SPEC: The empty pages of your own company

Gaps: 10, 10 answered
- Gap 1: How does the card tell "not covered" from "sources that disagree"? | answer: "yes to all, with the Evals button", to the full list with this pick: one title that is true for both, "Your documents don't settle this" | Bernardo, 2026-12-24 16:22
- Gap 2: What does Ask say while newer documents are read and Canon can already answer? | answer: "yes to all, with the Evals button", to the full list with this pick: it stays as it is | Bernardo, 2026-12-24 16:22
- Gap 3: Does a pressed suggested question go or stay? | answer: "yes to all, with the Evals button", to the full list with this pick: all three stay until a question is sent, and are back after a reload | Bernardo, 2026-12-24 16:22
- Gap 4: What does Ask say when the documents can't be answered from? | answer: "yes to all, with the Evals button", to the full list with this pick: the empty look, with "Canon can't use your documents yet, so there is nothing to answer from." | Bernardo, 2026-12-24 16:22
- Gap 5: Which documents count as "couldn't be read", and what does the line say for two? | answer: "yes to all, with the Evals button", to the full list with this pick: all but those with no rules in them, with the ones left waiting for money; one or two are named, from three they are counted | Bernardo, 2026-12-24 16:22
- Gap 6: What happens on the page when the documents become ready, or go? | answer: "yes to all, with the Evals button", to the full list with this pick: the box comes by itself, and when they go the empty page is back and keeps the question | Bernardo, 2026-12-24 16:22
- Gap 7: Do the asked-too-early cards keep "Copy for a person"? | answer: there are no such cards: "there should be no question field, date or cta in the Ask view if there are no documents" | Bernardo, 2026-12-24 16:13
- Gap 8: Are both "Add documents" buttons primary? | answer: there is one: "there should be no question field, date or cta in the Ask view if there are no documents" | Bernardo, 2026-12-24 16:13
- Gap 9: What does the Wiki's "See how it's built" say in an empty company? | answer: "yes to all, with the Evals button", to the full list with this pick: the same as the Wiki | Bernardo, 2026-12-24 16:22
- Gap 10: What happens to words already in the box when a suggested question is pressed? | answer: "yes to all, with the Evals button", to the full list with this pick: they are replaced, and the date stays | Bernardo, 2026-12-24 16:22

## Goal

A person whose own company is empty, still being read, or can't answer yet sees that on Ask, the Wiki, Review and Evals, in plain words, with the way to fix it one press away. Asking too early never calls the model. When the documents are in and none covers a question, Canon says so and offers to add one that does. This is the last piece of Phase 3b.

Core task: Get from any empty page to documents Canon can answer from.
Core task done when: "Documents" + "Add the sample documents"
Form after an edit: Ask's box keeps the question through any other page and back, as it does today
Focus when gone: the button or link of Ask's empty page goes when the documents are ready, focus lands in the box "Your question"
Button version: the build is words, links and buttons on pages that are there. Model needed for: nothing, build the button

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in

An empty page has to say no without feeling like a dead end. Where the two pull apart, the page says what is true first and then gives one way on.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/api/documents.test.ts` | against: fake
  Kept when: "never calls the model or counts the question"

## Acceptance criteria

Everything here is for "Your company" only. The two example companies and the read-only demo stay as they are.

Ask

- [ ] With no documents, Ask has no question box, no date and no "Ask" button. It looks like the other empty pages: its picture, "Ask", what the page is for, then "No documents yet, so there is nothing to answer from." and the button "Add documents".
- [ ] While documents are read for the first time it looks the same, with "Canon is still reading your documents. You can ask when it is done." and the link "See how far it is". When the reading is done the box comes by itself, within five seconds. announced: "Your documents are ready.", once.
- [ ] With documents that gave no rule, or that weren't finished, it looks the same, with "Canon can't use your documents yet, so there is nothing to answer from." and "Go to Documents".
- [ ] With something to answer from, the page is as today, and the line under "Ask" says "Ask a question. Every answer quotes the document it comes from." It never says "Ask Your company a question". It stays so while newer documents are read, because Canon still answers from the earlier ones.
- [ ] When a question is sent and the documents are gone by then, emptied in another tab, the page turns into the empty one. No model is called and no question is used up. The question is back in the box once there is something to answer from.
- [ ] While the company holds only the samples and nothing was asked yet, "Try one of these" stands under the box, with three questions: "Can I bring a guest for free?", "How much notice do I need to cancel?" and "Can I bring my dog?". The first has an answer, the second finds two documents that disagree, the third isn't covered. Pressing one replaces what is in the box, leaves the date, and puts the focus in the box. It isn't sent, because a question costs money. The three stay until a question is sent, and are back after a reload.
- [ ] Until the page knows where the company stands, it shows its title and a loading shape in place of the rest. When it can't find out, it shows the box as today, also when it could before: at once when the sign-in ended, and after three failed looks otherwise (added in the build).

Ask, not covered

- [ ] When Canon hands a question over because no rule settles it, the title is "Your documents don't settle this", with the reason as today. It is also the title when the documents disagree, because the engine doesn't say which of the two it was. When a document couldn't be read, a second line names it: "signed-waiver-scan.pdf couldn't be read, so Canon can't say what's in it." Two are both named. From three: "3 documents couldn't be read, so Canon can't say what's in them." A document with no rules in it was read, so it isn't listed. One left waiting because the money ran out is.
- [ ] "Copy for a person" stays the first action. Beside it is "Add a document that does", which opens the Documents page.
- [ ] A question handed over for another reason (a failed check, the money for the day) keeps today's title and has no "Add a document that does".

The Wiki and Review, and the Wiki's "See how it's built", which says the same as the Wiki

- [ ] With no documents, the Wiki says "No documents yet, so there are no rules to browse." and Review says "No documents yet, so nothing is open." Each has the button "Add documents".
- [ ] While documents are read for the first time, they say "Canon is still reading your documents. Its rules show here when it is done." and "Canon is still reading your documents. What they don't settle shows here when it is done.", with the link "See how far it is". They fill by themselves when it is done.
- [ ] With documents that can't be used yet, they say "Canon can't use your documents yet, so there is nothing here." with "Go to Documents".
- [ ] While newer documents are read, both keep showing what they have.
- [ ] Inside a sentence the company is "your company", with a small y.
- [ ] A question in your own company's Review shows what the documents say, and in place of the form: "Settling a question works in the two example companies for now." Today the form shows and saving it is refused.

Evals

- [ ] In your own company it always says "The test questions are about the two example companies, so there are no scores for your own documents." with the button "See an example company's scores", which opens the Evals page of the first example company, Halden Goods.

The Documents page

- [ ] The busy warning after "Add the sample documents" says "Canon is still reading your documents." and no longer "Add these when it is done.", since the button is gone by then.

## States to cover

- default
- empty
- loading
- error
- touch
- still reading
- documents without rules
- samples with suggested questions
- documents gone when asked
- not covered
- not covered with an unread document
- wiki empty
- review empty
- evals of your own company
- review question that can't be settled here
- hover
- focus
- selected | does not apply: nothing here is selected
- shortest content | does not apply: every word here is fixed
- least room
- phone
- wide window
- longest string
- missing optional fields
- one item
- many items

## Data to cover

- Longest realistic string: a document name of 255 characters, in "couldn't be read"
- Missing optional fields: a handoff with no reason
- Counts: 0, 1, 2 and 3 documents that couldn't be read
- Fixture source: the scripted client of the Documents page's stories, and `lib/kb/fixtures/`

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/documents/not-covered.png for a question handed over. The empty Ask page follows the Wiki's and Review's empty state instead of ask-empty.png, on the owner's word: "there should be no question field, date or cta in the Ask view if there are no documents, it should follow the look and feel of the other views if there are no documents" (Bernardo, 2026-12-24 16:13). The company keeps the name "Your company".

Sketch: docs/sketches/documents/

## Out of scope and protected paths

Out of scope:

- Saving a decision in your own company's Review. It needs `auth/`, `engine/`, `lib/kb/` and a place for the decisions, so it is a ticket of its own
- Eval questions for a person's own documents
- Suggested questions made from a person's own documents, which would call the model
- The two example companies, the read-only demo and the hosted copy
- New npm packages, a paid run

Protected paths, none of which this build changes:

- `auth/`
- `payments/`
- `lib/shared/`
- `lib/kb/`
- `engine/`
- `app/api/`
- `raw/`

## Definition of done

- G1 System fidelity
- G2 Types
- G3 Lint/format | exception: Canon has no eslint or prettier, and `npm run lint` checks the wiki
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene
  G9: about 280 source lines (200 x 1.4) in two pull requests: Ask, then the Wiki, Review and Evals. Stop and ask past 350 in either.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- By hand, in the running app without a key: every empty page, the samples and one suggested question

## Open questions

none
