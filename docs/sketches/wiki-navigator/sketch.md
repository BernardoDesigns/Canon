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

## Pick

- Pick: open
