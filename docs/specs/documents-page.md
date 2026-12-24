# SPEC: The Documents page

Gaps: 9, 9 answered
- Gap 1: Which client gives the page its documents? | answer: "everything else is approved", to the full list with this pick: a small one of its own in `components/documents/`, so the locked `lib/kb/` stays as it is | Bernardo, 2026-12-24 12:52
- Gap 2: What shows when several things are true at once? | answer: "everything else is approved", to the full list with this pick: what was read comes first, then one warning with every reason and one button | Bernardo, 2026-12-24 12:52
- Gap 3: Does the drop box stay after money ran out? | answer: "everything else is approved", to the full list with this pick: gone after the 50¢, because only "Start over" helps. It stays after the day's $2 | Bernardo, 2026-12-24 12:52
- Gap 4: What does the page say the day after the $2 ran out? | answer: "4. if its not a huge change let's change it to EST": the hour in Eastern time, 7 PM in winter and 8 PM in summer. Then "yes" to "Canon gets a new $2 every day at 7 PM Eastern.", because the first wording was wrong the next day | Bernardo, 2026-12-24 12:52 and 13:47
- Gap 5: Where does the focus go when the drop box goes, and when the warning is closed? | answer: "everything else is approved", to the full list with this pick: the title for the box. The box for the warning, or the title when there is none | Bernardo, 2026-12-24 12:52
- Gap 6: What shows when the connection is lost while reading? | answer: "everything else is approved", to the full list with this pick: the list stays as last known, with one warning above it, and the page keeps asking | Bernardo, 2026-12-24 12:52
- Gap 7: Does "24 rules" count older wordings? | answer: "everything else is approved", to the full list with this pick: no, only what Canon can answer from today | Bernardo, 2026-12-24 12:52
- Gap 8: What does the line under the title say while sending, and when done? | answer: "everything else is approved", to the full list with this pick: "Keep this page open until they are sent.", then the sketch's line about adding newer versions | Bernardo, 2026-12-24 12:52
- Gap 9: What does the "Start over" dialog show while it is emptying? | answer: "everything else is approved", to the full list with this pick: "Starting over" with a spinner, and it can't be closed until it works or fails | Bernardo, 2026-12-24 12:52

Times are UTC. The full list was posted to the owner at 12:27 with these picks, three changes from the sketch, and "Documents" only in "Your company".

## Goal

A person signed in to Canon opens "Your company", adds documents by dropping or choosing them, watches each one being read, and sees what couldn't be used and why. From there they go and ask. The server side exists already (`docs/specs/private-company.md`); this page draws it.

Core task: Add documents to your own company, see what Canon got from each one, and go on to ask a question.
Core task done when: "Ask a question"
Form after an edit: none, the page has no form that is edited
Focus when gone: the drop box goes when files are sent, focus lands on the title "Documents"; the warning about files goes when it is closed, focus lands on the drop box, or on the title when there is none; "Start over" goes when the company is empty, focus lands on the title "Documents"; "Read the rest" and "Try again" go when they are pressed, focus lands on the title "Documents"
Button version: the page is a drop box, a list and three buttons over routes that exist. Model needed for: nothing, build the button

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in
From Ask they pick "Your company" in the company menu, then "Documents" in the left nav.

They want one glance to say "it worked, go and ask", and some documents will only have worked partly. Where the two pull apart, what went wrong is never left out, but it is said in the document's own row and not at the top.

Promises:

- dropping the files is all it takes to have them read
  Check: `npx playwright test tests/storybook/documents-page.spec.ts` | against: fake
  Kept when: "Reading your documents"

## Acceptance criteria

Getting there

- [ ] The company menu has "Your company" after the demo companies. The read-only demo doesn't list it, and its address is not found there.
- [ ] "Documents" is in the left nav between Wiki and Review, only in "Your company". No demo company can take documents, so none shows it, and its address there is not found.
- [ ] Switching from Documents to a demo company opens that company's Ask page.
- [ ] The address is `/mine/documents`.

Adding

- [ ] With no documents the page says "Canon has nothing to answer from yet. Give it documents, and it answers only from what they say." Under it is the drop box, "Drop documents here, or choose files", then "PDF, Word, web page or Markdown. Up to 10 files, 5 MB each."
- [ ] The whole box is one button that opens the file chooser, so everything works without dragging. It takes many files at once. A drag over it shows Carbon's own highlight.
- [ ] On a device whose main pointer is a finger the words are "Choose files", because nothing can be dropped there.
- [ ] Every file is sent, whatever its kind, and the server judges each. The page never drops a file silently.
- [ ] While documents are sent or read the box is gone, because the server refuses more until it is done. It is gone after the 50¢ ran out too, because only "Start over" helps then, and stays after the day's $2 ran out. With 10 documents it is gone too, and the line says "That is all 10 documents. Start over to use others."
- [ ] A file that is dropped beside the box does nothing. The browser never leaves the page to open it.
- [ ] Files that weren't taken are named in one warning, "2 files weren't added", each with its reason: "is over 5 MB", "is not a PDF, Word, web page or Markdown file", "is already here", "didn't fit, 10 is the most", "is a folder. Drop the files in it". It can be closed, and the next drop replaces it. announced: the title and each line.

Watching

- [ ] While documents are sent the page says "Sending your documents", and under the title "Keep this page open until they are sent." Then it says "Reading your documents, 2 of 6 done" over a progress bar, where a document counts as done when it is read or can't be. Then "Comparing your documents", with a bar that has no end. While reading and comparing, under the title it says "You can leave this page. Canon keeps reading." announced: each of these lines when it starts, not each count.
- [ ] Each document has a row: its kind's icon, its name, and how it stands. The words always stand beside the icon, and never only a color.
- [ ] Waiting: "Waiting". Being read: "Reading".
- [ ] Read: "9 rules", with "1 rule" for one. Older wordings, rules that are over, and rules left out are said in a second line: "2 are older wordings, kept for past dates", "1 is no longer in force", "1 more was left out, because its words weren't found in the document exactly", "Pages 3 and 4 are pictures, so they weren't read".
- [ ] Read, and it disagrees with another: a warning icon, "1 rule", then "Disagrees with membership-terms.pdf".
- [ ] Can't be read: an error icon and the reason in plain words. `pictures`: "A picture of a page, with no words to quote". `damaged`: "The file is damaged, or takes too long to open". `locked`: "Locked with a password". `empty`: "No words in it". `too-long`: "Too long, about 10 pages is the most". `unsupported`: "Not a kind of file Canon reads". `no-rules`: "No rules found in it". `not-read`: "Canon couldn't make sense of it". `failed`: "Canon couldn't reach the model".
- [ ] The rows keep the order the documents were added in, so none jumps while someone reads.
- [ ] A reload, a second tab and coming back all show where things stand. While reading goes on and this page isn't the one that started it, it asks again every 5 seconds.
- [ ] When the connection breaks while reading, the page goes on by asking, and says nothing unless asking fails too. Then the rows stay as last known, under one warning, "The connection to Canon was lost. Canon may still be reading.", and it keeps asking until the warning can go. When the sign-in ended, the sign-in panel takes the list's place.

Done

- [ ] When it is ready: "5 documents read, 24 rules." and a link "Ask a question", to the company's Ask page. announced: the line. Focus doesn't move. The total counts only rules in force today: not older wordings, and not rules that are over.
- [ ] Under the title it then says "What Canon answers from. Add a newer version any time, and the old wording is kept." Without the box it is only "What Canon answers from."
- [ ] When no document gave a rule there is no such line and no link: "None of these gave Canon a rule to answer from. Try other documents."
- [ ] The bookshelf of the company appears when reading ends, without a reload, and goes with "Start over".

Not all of it

- [ ] When several of these are true, "5 documents read, 24 rules." with its link comes first, whenever Canon answers from these documents. Under it is one warning with every sentence that applies, and one button at most: "Read the rest" when any is waiting for more than the 50¢, otherwise "Try again".
- [ ] The 50¢ ran out: "3 documents weren't read. This company has used the 50¢ it may spend." with "Start over with fewer or shorter ones." There is no button that would only fail again.
- [ ] The day's $2 ran out: "3 documents weren't read, because Canon had used its $2 for the day. Canon gets a new $2 every day at 7 PM Eastern." and the button "Read the rest". The budget starts again at midnight UTC, so the hour is worked out for New York: 7 PM in winter, 8 PM in summer.
- [ ] The server stopped in the middle: "3 documents are still waiting." and the button "Read the rest". Stopped after the reading: "Canon read 3 documents but was stopped before it could use them." and "Try again".
- [ ] A document that `failed`: the button "Try again" once above the list, for all of them.
- [ ] They were read but not compared: "Your documents weren't compared, so Canon can't say yet where they disagree." with the money reason, or "Try again".
- [ ] The pages couldn't be made: "Canon read your documents but couldn't use them. Answers still come from before." or, with nothing from before, only the first sentence, and "Try again".

Start over

- [ ] "Start over" stands under the list whenever there is a document, also while reading. It opens a dialog: "Start over?", "This removes all 6 documents and everything Canon got from them. It can't be undone.", "Cancel" and a red "Start over". Cancel has the focus.
  Dismissed by: Cancel, Escape or the close button. A press outside does nothing, as in every Carbon dialog that asks
  Stays: until acted on
  Haptic: none, nothing in Canon buzzes
- [ ] While it empties, the red button says "Starting over" with Carbon's spinner, can't be pressed again and keeps the focus. The dialog can't be closed until it works or fails.
  Dismissed by: nothing, until it works or fails
  Stays: until it works or fails
  Haptic: none, nothing in Canon buzzes
- [ ] Afterwards the page is the empty one. The Ask page of the company keeps no question and no answer from before. announced: "Your company is empty."
- [ ] When it fails the dialog stays and says "It didn't work. Try again."
  Dismissed by: Cancel, Escape or the close button. A press outside does nothing, as in every Carbon dialog that asks
  Stays: until acted on
  Haptic: none, nothing in Canon buzzes

When it can't

- [ ] Signed out and not on the list get the same panel as the Wiki page, for "your documents", and signing in comes back here.
- [ ] On a hosted copy: "Adding your own documents works in a local copy of Canon for now." and no box.
- [ ] A drop over 50 MB: "That is more than 50 MB at once. Nothing was added." The page stays as it was.
- [ ] Busy, because another tab started: the page shows that reading, and says "Canon is still reading. Add these when it is done."
- [ ] When a document was added, an answer from before it no longer counts: its question is back in the Ask box, not sent. While documents are being read, asking the same question again asks it.
- [ ] "Read the rest" or "Try again" fails: "Canon didn't start reading", with why, and the button stays.
- [ ] Any other failure to send: "Your documents weren't added", with why, and the box stays.
- [ ] The first look failing is the same block as on the Wiki, with "Try again".

Everywhere

- [ ] It works by keyboard alone, and has no sideways scroll at 320px. A name of 255 characters wraps.
- [ ] Below Carbon md a row's words go under its name.
- [ ] Every color, size and space is a Canon token or a Carbon component's own.
- [ ] Stories have no path to the network: the page gets its data from a small client of its own in `components/documents/`, which is handed to it.

## States to cover

- default
- loading
- empty
- touch
- sending
- reading
- comparing
- ready
- disagreement
- files refused
- no rules
- setup money out
- day money out
- stopped in the middle
- some failed
- not compared
- pages failed
- ten documents
- one item
- many items
- missing optional fields
- shortest content
- least room
- hover
- focus
- selected | does not apply: nothing on this page is selected
- start over dialog
- starting over
- start over failed
- connection lost
- several at once
- signed out
- hosted
- load failed
- send failed
- busy elsewhere
- longest string
- phone
- wide window

## Data to cover

- Longest realistic string: a file name of 255 characters
- Missing optional fields: a document with no rules, and a setup with no `not_compared`
- Counts: 0 documents, 1, 6 and 10
- Fixture source: the six climbing gym documents by name, with made-up counts written in the story file. Nothing from a paid run

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/documents/pick-empty.png, pick-reading.png, pick-ready.png and pick-phone.png. It differs in three ways, each because of how the server ended up. The box is gone while reading, because more is refused then. Two documents can be read at once, so the bar counts what is done and names no document. The sample documents' button waits for their saved results (3b-4).

Sketch: docs/sketches/documents/

## Out of scope and protected paths

Out of scope:

- "Add the sample documents" and replaying their saved results (3b-4)
- What Ask, Wiki, Review and Evals say in a company with nothing in it (3b-6). They open for "Your company" and show what they show today
- Removing one document, renaming the company
- Any change to the routes or the engine
- New npm packages, a paid run

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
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
- G10 Taste
- G11 Motion

G9: about 450 source lines, a guess, in two pull requests. First the way there and the page with its list, then "Start over", what ran out and the other ways it goes wrong. Stop and ask past 350 in either.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- By hand, in the running app: add three real files, watch them, reload in the middle, ask, start over

## Open questions

none
