# Sketch: graph-view-lines

## Inputs

- User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
- Arrives from: the Wiki, signed in or in the read-only demo
- Options: 4
- Finish: polished
- Surface: the Graph view, from 42rem up, with the words column from the graph-view-words round
- Real components: AppShell, GraphPage, Table, Link, the quote box
- Look: structure only
- Kind: flat
- Sheet: sheet.png

## Options

- opt-1 | structure: the lanes stay and no line shows until a page is pressed, then only that page's lines | assumes: people will press before they judge the links
- opt-2 | structure: one shared line for each page, with a branch to each rule it links | assumes: a trunk with branches reads faster than separate lines
- opt-3 | structure: rules with the same links stand in one group, and the group has the line | assumes: it is fine to reorder the rules by what they link to
- opt-4 | structure: no lines, a table with a row per rule and a column per page it can link to | assumes: seeing which rule links to what matters more than looking like a graph
Shared: the words column on the right, with the pressed rule's quote, "Open this rule" and its links

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, desktop, light and dark
- GraphPage | from: components/graph/GraphPage.tsx | states: Returns, Refunds and Privacy, nothing pressed and "Return window" pressed
- Table | from: node_modules/@carbon/react | states: rest, one row selected
- Link | from: node_modules/@carbon/react | states: enabled
- the quote box | from: components/answer/answer.module.scss | states: one quote

## Pick

- Pick: opt-4
- Shot: opt-4-final-rest.png
- Shot: opt-4-final-pressed.png
- Shot: opt-4-final-pressed-dark.png
- Shot: opt-4-final-refunds.png
- Shot: opt-4-final-privacy.png
- Shot: opt-4-final-brightwater.png
- Source: stories/sketches/GraphLines.stories.tsx
- Setting: marks = a filled check mark for a quote, a blue link icon for a link Canon made, redrawn after the pick at the owner's ask
- Setting: headings = "Quoted from" over the sources, "Related to" over the related pages
- Setting: left out = the policy's own column, and "Related to" when nothing is related
- Setting: rule column = 38%
- Setting: words column = 20rem, from a 75rem (1200px) window; narrower than that it goes under the table
