# Sketch: graph-view-words

## Inputs

- User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
- Arrives from: the Wiki, signed in or in the read-only demo
- Options: 3
- Finish: polished
- Surface: the Graph view after a rule is pressed, from 42rem up
- Real components: AppShell, GraphPage, Link, the quote box
- Look: structure only
- Kind: flat
- Sheet: sheet.png

## Options

- opt-1 | structure: the words go under the lanes, above the list of links | assumes: people will scroll down after a press
- opt-2 | structure: a column on the right that is always there, with the words first and the links under them | assumes: narrower lanes are worth words that show at once; a narrow window gets opt-1's place instead
- opt-3 | structure: the words open in the lane, right under the pressed rule, and the links stay under the lanes | assumes: boxes that move down on a press are fine
Shared: the exact quote in the clause page's grey box, and "Open this rule"

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, desktop, light and dark
- GraphPage | from: components/graph/GraphPage.tsx | states: Returns, nothing pressed and "Damaged or wrong items" pressed
- Link | from: node_modules/@carbon/react | states: enabled
- the quote box | from: components/answer/answer.module.scss | states: one quote

## Pick

- Pick: opt-2
- Shot: opt-2-arrival-1280.png
- Shot: opt-2-1280.png
- Shot: opt-2-arrival-1280-dark.png
- Shot: opt-2-1280-dark.png
- Shot: opt-2-800.png
- Source: stories/sketches/GraphWords.stories.tsx
- Setting: column width = 20rem
- Setting: the column needs = a 75rem (1200px) window, corrected from the sketch's 66rem, where a long word in a lane had to break
- Setting: narrower than that = opt-1's place, under the lanes
