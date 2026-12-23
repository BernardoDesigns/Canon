# Sketch: review-list

## Inputs

- User: a support lead with a few minutes between customers, clearing what the documents don't settle
- Arrives from: Review in the side nav, signed in, with nothing picked. A demo visitor arrives with no sign-in, on the same list
- Options: 4
- Finish: polished
- Surface: the Review page, listing a company's open questions and showing one
- Real components: AppShell, Evidence, Carbon Button, Carbon Tag, Carbon DataTable
- Look: structure only
- Kind: interactive
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: every question in one list, then only the question picked | assumes: a person reads the list from the top; the reason is a tag on each row
- opt-2 | structure: the list stays on the left and the chosen question is beside it, with the first one open | assumes: a person goes through several questions in a row; on a phone it is the same as opt-1
- opt-3 | structure: the reasons first, each with its count, then only that reason's questions, then one question | assumes: a person clears one kind of question at a time; a reason with no question isn't shown
- opt-4 | structure: every question in one sortable table, where a row opens in place | assumes: a person sorts and compares; a cramped table on a phone is acceptable
Shared: the page title and count, and everything shown about one question. No option closes a question or gives it an owner, which is S6

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: the Review section open, desktop and phone, light and dark
- Evidence | from: components/clause/Evidence.tsx | states: two sources that disagree
- Carbon Button | from: node_modules/@carbon/react | states: ghost, as the way back
- Carbon Tag | from: node_modules/@carbon/react | states: warm gray, gray, red, outline
- Carbon DataTable | from: node_modules/@carbon/react | states: rows closed, one row open

## Pick

- Pick: opt-3
- Shot: opt-3-brightwater-1-reasons-desktop-dark.png
- Shot: opt-3-brightwater-1-reasons-desktop.png
- Shot: opt-3-brightwater-1-reasons-phone-dark.png
- Shot: opt-3-brightwater-1-reasons-phone.png
- Shot: opt-3-brightwater-2-questions-desktop-dark.png
- Shot: opt-3-brightwater-2-questions-desktop.png
- Shot: opt-3-brightwater-2-questions-phone-dark.png
- Shot: opt-3-brightwater-2-questions-phone.png
- Shot: opt-3-brightwater-3-question-desktop-dark.png
- Shot: opt-3-brightwater-3-question-desktop.png
- Shot: opt-3-brightwater-3-question-phone-dark.png
- Shot: opt-3-brightwater-3-question-phone.png
- Shot: opt-3-busy-1-reasons-desktop-dark.png
- Shot: opt-3-busy-1-reasons-desktop.png
- Shot: opt-3-busy-1-reasons-phone-dark.png
- Shot: opt-3-busy-1-reasons-phone.png
- Shot: opt-3-busy-2-questions-desktop-dark.png
- Shot: opt-3-busy-2-questions-desktop.png
- Shot: opt-3-busy-2-questions-phone-dark.png
- Shot: opt-3-busy-2-questions-phone.png
- Shot: opt-3-busy-3-question-desktop-dark.png
- Shot: opt-3-busy-3-question-desktop.png
- Shot: opt-3-busy-3-question-phone-dark.png
- Shot: opt-3-busy-3-question-phone.png
- Shot: opt-3-halden-1-reasons-desktop-dark.png
- Shot: opt-3-halden-1-reasons-desktop.png
- Shot: opt-3-halden-1-reasons-phone-dark.png
- Shot: opt-3-halden-1-reasons-phone.png
- Shot: opt-3-halden-2-questions-desktop-dark.png
- Shot: opt-3-halden-2-questions-desktop.png
- Shot: opt-3-halden-2-questions-phone-dark.png
- Shot: opt-3-halden-2-questions-phone.png
- Shot: opt-3-halden-3-question-desktop-dark.png
- Shot: opt-3-halden-3-question-desktop.png
- Shot: opt-3-halden-3-question-phone-dark.png
- Shot: opt-3-halden-3-question-phone.png
- Source: opt-3.html
- Setting: number = the same large size on the cards and at the top of steps two and three, in the same place in steps two and three
- Setting: step two = the reason's count, with its questions numbered from 1
- Setting: step three = the question's own number, then "of" the count
- Setting: left menu = stays in all three steps, so the number doesn't move sideways
