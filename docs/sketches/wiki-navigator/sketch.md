# Sketch: wiki-navigator

## Inputs

- User: someone checking what Canon knows, often a reviewer looking at Canon as a portfolio piece
- Arrives from: Wiki in the side nav, signed in, or with no sign-in in the read-only demo
- Options: 4
- Finish: polished
- Surface: the Wiki page, browsing and searching a company's rules
- Real components: AppShell, Carbon Search, ContainedList, DataTable, Tag, Link, Dropdown
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: one column like a table of contents, search on top, each policy a section listing its rules in force; a search replaces the sections with one list of matches | assumes: the whole wiki fits one scroll (37 rules for Halden, 25 for Brightwater)
- opt-2 | structure: policies in a list on the left, the chosen policy's rules on the right; on a phone the list comes first and a policy opens on its own | assumes: a person browses by policy first; search narrows the counts beside each policy
- opt-3 | structure: search first, then "Start here" (rules where sources disagree, rules that changed) and the policies as chips | assumes: a person comes to look something up, and the rules worth a look are the disputed and changed ones
- opt-4 | structure: every rule in one table with policy, in force since and flags, searched and filtered by policy | assumes: a person scans and sorts across policies; on a phone the table is cramped
Shared: the same title, the count of policies and rules in force, the search over each rule's name, plain words and quote, the "Sources disagree" and "Changed" flags, and the no-results message with a way to ask instead

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, desktop and phone
- Carbon Search | from: node_modules/@carbon/react | states: empty, with a query
- ContainedList | from: node_modules/@carbon/react | states: default, one item current
- DataTable | from: node_modules/@carbon/react | states: with rows, empty
- Tag | from: node_modules/@carbon/react | states: warm gray, outline, gray as a button
- Link | from: node_modules/@carbon/react | states: default
- Dropdown | from: node_modules/@carbon/react | states: inline, closed

## Pick

- Pick: opt-2
- Shot: opt-2-default-desktop.png
- Shot: opt-2-default-phone.png
- Shot: opt-2-searching-desktop.png
- Shot: opt-2-searching-phone.png
- Shot: opt-2-none-desktop.png
- Shot: opt-2-none-phone.png
- Source: stories/sketches/WikiNavigator.stories.tsx
- Setting: layout = policies on the left with a count each, the chosen policy's rules on the right; from 42rem up the first policy is open, on a phone the list comes first and a policy opens on its own with "All policies" to go back
- Setting: search on a phone = the policies with matches are highlighted in the light blue of the marks (--cds-highlight); on desktop the counts change and the right pane lists the matches
- Setting: no results on a phone = the "No rule mentions" message above the list
