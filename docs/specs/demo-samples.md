# SPEC: Walk the sample documents in the demo

Gaps: 6, 6 answered
- Gap 1: Which two questions are asked again as of January 15, 2026? | answer: your picks, shown the full list: "How much is an Adult membership?" and "Does it cost anything to freeze my membership?" | Bernardo, 2026-12-24 15:18
- Gap 2: What does Evals in "Your company" say once the documents are in? | answer: your picks, shown the full list: the same empty page and button, with "Scores are shown for the two example companies only." | Bernardo, 2026-12-24 15:18
- Gap 3: What does the empty Documents page look like without the drop box? | answer: your picks, shown the full list: the line under the title, one sentence about the documents and a filled button | Bernardo, 2026-12-24 15:18
- Gap 4: What does the line on an example company's Ask say once the documents are in, or when the questions didn't load? | answer: your picks, shown the full list: "Or go back to your company and its documents.", and it shows in every state | Bernardo, 2026-12-24 15:18
- Gap 5: When Canon hands off a question there, does the card name the scan it couldn't read? | answer: your picks, shown the full list: yes, in the full app's words, without the button to add a document | Bernardo, 2026-12-24 15:18
- Gap 6: What does a rule's own address show in a tab where the documents aren't in? | answer: your picks, shown the full list: the rule, in any tab | Bernardo, 2026-12-24 15:18

## Goal

A visitor to the read-only demo sees what Canon is for: an empty company, six documents, and answers that quote them. They press one button, the climbing gym's documents come in with what the model once found in each, and they pick recorded questions about them. It is step 2 of Phase 4. No model runs, nothing is stored for them on the server, and nobody's own file is ever sent.

Core task: Take an empty company to an answer that quotes one of its documents.
Core task done when: "Quoted from source"
Form after an edit: none, no form is edited
Focus when gone: "Add the sample documents" goes when it is pressed, focus lands on the title "Documents"
Button version: one button over saved results and recorded answers. Model needed for: recording the answers once, before anything is built on them

## User and core tension

User: a visitor who has a few minutes, such as someone hiring a designer, and no documents at hand
Arrives from: Ask in Halden Goods, the demo's first page, signed out

They want to see the whole story happen, and nothing is really being read. Where the two pull apart, the page says that Canon read these documents earlier and saved what it found.

Promises:

- answers truthfully
  Check: `npx vitest run tests/engine/demo-company.test.ts` | against: real
  Kept when: "every recorded answer passed its check and quotes its document word for word"
- it costs nothing per visitor
  Check: `npx vitest run tests/app/demo-no-model.test.ts` | against: fake
  Kept when: "never"

## Acceptance criteria

The way in

- [ ] The demo still opens on Ask in Halden Goods. The company menu has a third entry, "Your company", there from the first visit.
- [ ] On Ask in the two example companies, under the questions, one line says "Or start with an empty company and add its documents." The words "start with an empty company" are a link to the Documents page of "Your company". With the documents in, it says "Or go back to your company and its documents.", with "go back to your company" as the link. The line shows in every state, a failed load included.
- [ ] Before the documents are in, Ask, the Wiki and Review in "Your company" say what they say today in an empty company, each with "Add documents". Evals says what it says today, and the same after the documents are in, with the note "Scores are shown for the two example companies only."

Adding the documents

- [ ] The empty Documents page has no drop box, because the demo can't take a file. It says "In the demo, Canon works with six made-up documents from a climbing gym. Two of them disagree, and one can't be read." and has the button "Add the sample documents", filled, because it is the only thing to do there. The line under the title stays. The heading "No documents handy?" goes.
- [ ] A file dropped on the page anyway is not opened and not sent.
- [ ] Pressing the button works as in the full app: the rows show as "Waiting" and fill in from the top about half a second apart, or all at once for someone who asked for less motion. It ends in "5 documents read, 198 rules." with "Ask a question". The word "Reading" never shows. announced: "Adding the sample documents", then "5 documents read, 198 rules." focus: the title "Documents".
- [ ] The line "Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on December 24, 2026, and saved what it found." shows from the first row on.
- [ ] With the documents in, there is no drop box either. "Start over" empties the company again.

Asking

- [ ] Ask in "Your company" works as in the example companies: a list of recorded questions, and picking one shows its answer with its quotes. The first six show an answer, a disagreement, a gap, and one question on two dates.
- [ ] The lines at the top say "A read-only demo of your company. Pick a question to see the answer Canon recorded for it." and "You can't type your own here, because no AI model runs in the demo."
- [ ] A question that failed its check in the recorded run is never shown, as in the example companies.
- [ ] When Canon hands off a question there, the card has the full app's words, with "signed-waiver-scan.pdf couldn't be read, so Canon can't say what's in it.", and no button to add a document.
- [ ] A rule opened at its own address shows the rule, in any tab. Ask, the Wiki and Review in that tab still start empty.
- [ ] A quote opens the rule with its exact words. The Wiki, the Graph view and Review show what these six documents gave.

What is kept

- [ ] That the documents are in is remembered in the browser tab only. A reload keeps it. Closing the tab forgets it, and another visitor starts empty.
- [ ] The server keeps nothing about a visitor and is told nothing. It gives everyone the same finished company.
- [ ] Where the browser refuses to remember, the walk still works until the page is reloaded.
- [ ] The whole walk, from the empty page to an answer, the Wiki and Review, stays inside the 20 requests a minute.
- [ ] Adding, removing and reading documents stay refused by the server in the demo, as today.
- [ ] The full app works exactly as before, its Documents page with the drop box included.

The finished company

- [ ] Its pages are in the repo, in `demo/mine/`, made by one command from `samples/larkspur-climbing/saved/`, with its test questions and the recorded run beside them. Nobody edits the pages by hand. The documents stay in `samples/`, with no second copy.
- [ ] Tests watch it: the pages are exactly what the command makes, Canon's own lint passes on them, and every recorded quote is in its document word for word.

The paid run

- [ ] One run of 15 questions on `claude-sonnet-5-6`, on the owner's Mac, where the key is. Expected cost is about 10¢, from what the last 145 recorded answers cost (0.4¢ each, 0.9¢ at most). It stops by itself at 50¢.
- [ ] The questions are 13 of the 14 that the documents were written for, and two of them again as of January 15, 2026, when the 2025 terms were in force: "How much is an Adult membership?" ($82 then, $89 now) and "Does it cost anything to freeze my membership?" (free then, $10 a month now). Left out: "Can I bring my friend tonight at 6?", because Canon's search doesn't find the two rules it needs, so its answer would be a needless handoff.
- [ ] What each answer has to say and quote is written down before the run. If fewer than 12 of the 15 pass, or no disagreement or no gap does, the build stops and asks. A second run needs a new yes.

## States to cover

- default
- empty
- least room
- phone
- wide window
- hover
- focus
- touch
- samples filling in
- samples ready
- Ask before the documents
- Ask after the documents
- questions didn't load
- too many requests
- the link on an example company's Ask
- selected | does not apply: nothing here is selected
- longest string
- shortest content | does not apply: every word here is fixed

## Data to cover

- Longest realistic string: "I'm certified at another gym. Do I still have to take a belay test?", 67 characters
- Missing optional fields: the scan, which has no text, no date and no rules
- Counts: 0 and 6 documents, 12 to 15 questions
- Fixture source: `demo/mine/`

## Motion to cover

- fill-in | state: samples filling in | starts: click on the Add the sample documents button

## Visual baseline

docs/sketches/documents/pick-empty.png and pick-ready.png. It differs in one way: no drop box, because the demo can't take a file.

Sketch: docs/sketches/documents/

## Out of scope and protected paths

Out of scope:

- Dragging the six sample files into the box. It needs its own sketch
- Visitors' own documents and typed questions (Phase 4b)
- The four documents to add later, such as the waiver as text
- Fixing the search for the question that was left out
- New npm packages, and any change to how Canon reads, compares or answers

Protected paths this build must change, each with the owner's OK:

- `auth/gate.ts`: in the demo, "Your company" opens the one finished company instead of "not found"
- `app/api/[tenant]/documents/route.ts`: in the demo, looking at the documents returns the finished list. Adding and removing stay refused
- `lib/kb/demo.ts`: recorded answers are looked up in the company's own folder

Not touched: `engine/`, `raw/`.

## Definition of done

Two pull requests. First the finished company, its questions and the recorded run, with about 100 source lines. Then the pages, about 200. Stop at 350 each.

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
- G11 Motion | exception: layout-shift, the list makes room for the result, as after a real reading

Also:

- The browser test of the finished demo walks it: empty, add, a question, its quote, the Wiki, Review, start over
- By hand on the private link once it is merged

## Open questions

none
