# SPEC: The empty pages of your own company

## Goal

A person whose own company is empty, still being read, or can't answer yet sees that on Ask, the Wiki, Review and Evals, in plain words, with the way to fix it one press away. Asking too early never calls the model. When the documents are in and none covers a question, Canon says so and offers to add one that does. This is the last piece of Phase 3b.

Core task: Get from any empty page to documents Canon can answer from.
Core task done when: "Documents" + "Add the sample documents"
Form after an edit: Ask's box keeps the question through "Add documents" and back, as it does through any other page today
Focus when gone: a suggested question goes when it is pressed, focus lands in the box "Your question"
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

Ask, before a question

- [ ] With no documents, the line under "Ask" says "Canon has nothing to answer from yet. Give it documents, and it answers only from what they say." Under it is the primary button "Add documents", which opens the Documents page. The box, the date and "Ask" stay under it, and "Ask" is a tertiary button.
- [ ] While documents are read, the line says "Canon is still reading your documents. You can ask when it is done." with a link "See how far it is". While the samples are added it is the same line. When the reading is done the page changes by itself, within five seconds. announced: "Your documents are ready.", once.
- [ ] With documents that gave no rule, or that weren't finished, the line says "Canon can't answer from your documents yet." with a link "Go to Documents".
- [ ] With something to answer from, the line says "Ask a question. Every answer quotes the document it comes from." It never says "Ask Your company a question".
- [ ] While the company holds only the samples and nothing was asked yet, "Try one of these" stands under the box, with three questions: "Can I bring a guest for free?", "How much notice do I need to cancel?" and "Can I bring my dog?". The first has an answer, the second finds two documents that disagree, the third isn't covered. Pressing one puts it in the box and the focus with it. It isn't sent, because a question costs money. The three stay until a question was asked.
- [ ] Until the page knows where the company stands, it shows its title and a loading shape in place of the rest. When it can't find out, it shows the box as today.

Ask, asked too early

- [ ] Asked with no documents, the card under the box is titled "Canon has no documents yet" and says "Canon answers only from your documents, and there are none. It won't guess." and "Your question is kept, so you can ask it again once they are in." with the button "Add documents". No model is called and no question is used up. announced: the title and the first sentence.
- [ ] Asked while Canon reads, the card is titled "Canon is still reading" and says "Your question is kept. Ask it again when the documents are ready." with "Ask again" and "See how far it is".
- [ ] Asked with documents that can't be answered from, the card says why in the server's words, with "Go to Documents".
- [ ] None of the three is red: they are information, not errors.

Ask, not covered

- [ ] When no rule settles the question, the title is "Your documents don't cover this", with the reason as today. When a document couldn't be read, a second line names it: "signed-waiver-scan.pdf couldn't be read, so Canon can't say what's in it." With more than two: "3 documents couldn't be read, so Canon can't say what's in them."
- [ ] "Copy for a person" stays the first action. Beside it is "Add a document that does", which opens the Documents page.
- [ ] A question handed over for another reason (sources that disagree, a failed check, the money for the day) keeps today's title and has no "Add a document that does".

The Wiki and Review

- [ ] With no documents, the Wiki says "No documents yet, so there are no rules to browse." and Review says "No documents yet, so nothing is open." Each has the button "Add documents".
- [ ] While documents are read for the first time, they say "Canon is still reading your documents. Its rules show here when it is done." and "Canon is still reading your documents. What they don't settle shows here when it is done.", with the link "See how far it is". They fill by themselves when it is done.
- [ ] With documents that can't be used yet, they say "Canon can't use your documents yet, so there is nothing here." with "Go to Documents".
- [ ] While newer documents are read, both keep showing what they have.
- [ ] Inside a sentence the company is "your company", with a small y.
- [ ] A question in your own company's Review shows what the documents say, and in place of the form: "Settling a question works in the two example companies for now." Today the form shows and saving it is refused.

Evals

- [ ] In your own company it always says "The test questions are about the two example companies, so there are no scores for your own documents." with no button.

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
- asked with no documents
- asked while reading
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

docs/sketches/documents/ask-empty.png, asked-with-no-documents.png and not-covered.png. They differ in two ways: the company keeps the name "Your company", and a question asked too early stays under the box, where Canon shows every question that got no answer, instead of on a page of its own.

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
  G9: about 340 source lines (240 x 1.4) in two pull requests: Ask, then the Wiki, Review and Evals. Stop and ask past 350 in either.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- By hand, in the running app without a key: every empty page, a question asked too early, the samples and one suggested question

## Open questions

none
