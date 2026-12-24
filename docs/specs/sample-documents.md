# SPEC: The sample documents

Gaps: 3, 3 answered
- Gap 1: What shows between the press and the server's reply? | answer: "yes to all", to the full list with this pick: the bar alone, with no rows, so a failure never leaves rows that vanish | Bernardo, 2026-12-24 14:53
- Gap 2: May the list move down when the fill-in ends? | answer: "yes to all", to the full list with this pick: yes, as after a real reading, with an exception to the motion check | Bernardo, 2026-12-24 14:53
- Gap 3: What does the line under the title say while the rows fill in? | answer: "yes to all", to the full list with this pick: the made-up documents line, from the first row on | Bernardo, 2026-12-24 14:53

Times are UTC. The list also had the pace of the rows, the hosted copy left for Phase 4, the locked folders `engine/` and `app/api/`, and merging it when it is reviewed and green.

## Goal

A person with an empty company and no documents at hand presses one button and gets six made-up documents from a climbing gym, already read. They see what Canon got from each, where two of them disagree and which one it couldn't read, and go on to ask. The real model read these six once, on December 24, 2026, for 29¢. What it found is saved in the repo, so adding them calls no model and costs nothing.

Core task: Get Canon to answer about a company without using any documents of your own.
Core task done when: "5 documents read, 198 rules." + "Ask a question"
Form after an edit: none, the page has no form that is edited
Focus when gone: "Add the sample documents" goes when it is pressed, focus lands on the title "Documents"
Button version: the build is one button over saved results. Model needed for: nothing, build the button

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in
From Ask they pick "Your company" in the company menu, then "Documents" in the left nav.

They want to see Canon at work right away, and what they see was read earlier. Where the two pull apart, the page says so in plain words and never claims to be reading.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/engine/samples.test.ts` | against: fake
  Kept when: "every rule quotes its sample document word for word"

## Acceptance criteria

The button

- [ ] With no documents, under the drop box and its limits, the page says "No documents handy?", then "Use six made-up documents from a climbing gym. Two of them disagree, and one can't be read." and a button "Add the sample documents".
- [ ] It is there only while the company is empty. Nothing about samples shows while files are sent or once there is a document.
- [ ] It works by keyboard alone, and has no sideways scroll at 320px.

Adding them

- [ ] Pressing it takes the box and the button away and shows a progress bar, "Adding the sample documents", with no rows and no line under the title. When the server has answered, all six rows show as "Waiting" and the bar says "Adding the sample documents, 2 of 6 done". The rows fill in from the top, about half a second apart, each going from "Waiting" to its result. The word "Reading" never shows. announced: "Adding the sample documents", once, not each count. focus: the title "Documents".
- [ ] For someone who asked their device for less motion, all six results show at once.
- [ ] The results are really there before the first row fills in. Leaving, a reload and a second tab show the finished list at once.
- [ ] No model is called, with a key or without one, and nothing is added to the day's spending. It works when the day's $2 is used up.
- [ ] When it is done, everything on the page is as after a real reading: "5 documents read, 198 rules." with "Ask a question", the six rows with their rules, older wordings and the disagreement, the drop box, the bookshelf and "Start over". announced: "5 documents read, 198 rules."
- [ ] Under the title, from the first row on and while the company holds only the samples, it says "Made-up documents from Larkspur Climbing, a climbing gym. Canon read them on December 24, 2026, and saved what it found." announced: nothing.

Afterwards

- [ ] The company is still called "Your company".
- [ ] Ask, the Wiki and Review work on the samples as on any added documents. A question is answered live, and counts toward the day like any other.
- [ ] A person can add up to four documents of their own beside the samples. Only the new ones are read, then all are compared again, inside the usual 50¢, of which the samples used nothing. The line about made-up documents goes then.
- [ ] Adding one of the sample files by hand is refused as "is already here".
- [ ] "Start over" removes them like any other documents, and the button is back.

When it can't

- [ ] In a company that already has documents, by another tab, nothing is added and the page shows what is there.
- [ ] While documents are being read or the company is being emptied, it is refused as busy: "The sample documents weren't added", with "Canon is still reading. Add these when it is done."
- [ ] Any other failure: "The sample documents weren't added", with why. The box and the button stay.
- [ ] When the reply is lost, the page looks at the company before it says anything. If the samples are there, it shows them and no warning.
- [ ] While the server adds them, a reload, a second tab and "Try again" say "Adding the sample documents", and a second press waits for them.
- [ ] Signed out, not on the list, a hosted copy, a demo company and the read-only demo answer exactly as the Documents routes do today.

The saved results

- [ ] `samples/larkspur-climbing/` holds the six documents, what the model returned for them, and the questions they were written for. Nobody edits the saved results by hand: a test fails when a document no longer matches its fingerprint, or a saved quote isn't in its document word for word.
- [ ] `tools/samples/read.ts` made them. It refuses to run while they are there, and another run needs the owner's OK.
- [ ] Every quote that the 14 starter questions need is in the pages made from the samples, and both planted disagreements are filed.
- [ ] Canon makes the pages again each time from the saved results, so a change to how pages are made reaches the samples too.

## States to cover

- default
- empty
- touch
- samples filling in
- samples ready
- samples and one own document
- samples not added
- samples busy
- hover
- focus
- selected | does not apply: nothing on this page is selected
- shortest content | does not apply: every word here is fixed
- least room
- phone
- wide window
- longest string
- missing optional fields
- one item
- many items

## Data to cover

- Longest realistic string: "membership-terms-2025.pdf", 25 characters, the longest name of the six
- Missing optional fields: the scan, which has no text, no date and no rules
- Counts: 0, 6 and 7 documents, where 7 is "many items". "one item" is the samples filling in with one row done, because the six are only added together
- Fixture source: `samples/larkspur-climbing/`, from the one paid run

## Motion to cover

- fill-in | state: samples filling in | starts: click on the Add the sample documents button

## Visual baseline

docs/sketches/documents/pick-empty.png and pick-ready.png. It differs in one way: the company keeps the name "Your company", because it stays the person's own.

Sketch: docs/sketches/documents/

## Out of scope and protected paths

Out of scope:

- Saved answers. A question about the samples calls the model like any other, 1 to 2¢ each
- The hosted copy. It has nowhere to keep a person's company until hosted storage exists (Phase 4)
- Suggested questions about the samples on the Ask page (3b-6)
- The documents to add later, such as the waiver as text and the youth guide
- Changing how rules are read or compared
- New npm packages, a paid run

Locked files this build has to change, each with the owner's OK:

- `engine/setup.ts`, `engine/setup-state.ts`: fill an empty company from the saved results, and say that it holds only samples
- `app/api/[tenant]/documents/samples/route.ts` (new): the request the button sends

Protected paths:

- `auth/`
- `payments/`
- `lib/shared/`
- `lib/kb/`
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
  G9: about 270 source lines (190 x 1.4). Stop and ask past 350.
- G10 Taste
- G11 Motion | exception: layout-shift, the list makes room for the result and the drop box, as after a real reading

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- By hand, in the running app without a key: add the samples, reload, open the Wiki and Review, start over

## Open questions

none
