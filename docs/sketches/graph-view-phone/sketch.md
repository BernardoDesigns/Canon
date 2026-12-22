# Sketch: graph-view-phone

## Inputs

- User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
- Arrives from: the Wiki, signed in or in the read-only demo
- Options: 3
- Finish: polished
- Surface: the Graph view below 42rem, where its lanes don't fit
- Real components: AppShell, WikiPage, EmptyState, Button
- Look: structure only
- Kind: flat
- Sheet: sheet.png

## Options

- opt-1 | structure: the Wiki's link opens a page that holds only the message, with the way back above it | assumes: pressing into a page that can't be used is fine when the way back is there
- opt-2 | structure: the same page, with a Copy link button under the message | assumes: people will come back to it on a computer; a link is how they carry it over
- opt-3 | structure: the Wiki says it before the press, as a plain line where the link was, and the message page is met only from a shared link | assumes: a link nobody can use is worse than no link; a shared link still has to land somewhere
Shared: the message is the same in all three, "View this from a larger screen", built from the real empty state

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, phone, light and dark
- WikiPage | from: components/wiki/WikiPage.tsx | states: Returns open, phone
- EmptyState | from: components/shell/EmptyState.tsx | states: with a laptop pictogram and its own words
- Button | from: node_modules/@carbon/react | states: tertiary with an icon

## Pick

- Pick: opt-3
- Shot: opt-3-375.png
- Shot: opt-3-320.png
- Shot: opt-3-375-dark.png
- Shot: opt-3-320-dark.png
- Shot: opt-1-375.png
- Shot: opt-1-320.png
- Shot: opt-1-375-dark.png
- Shot: opt-1-320-dark.png
- Source: stories/sketches/GraphPhone.stories.tsx
- Setting: the Wiki's line = "See how it's built on a desktop or laptop.", plain muted text where the link stands on a wide screen
- Setting: a shared link = opt-1's page, "Back to the Wiki", a laptop pictogram, "View this from a larger screen", "Open it on a desktop or laptop to see how Returns is built."
