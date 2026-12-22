# Sketch: graph-view

## Inputs

- User: a reviewer looking at Canon as a portfolio piece, checking that the AI's connections are grounded
- Arrives from: the Wiki, signed in or in the read-only demo
- Options: 4
- Finish: polished
- Surface: the Graph view, how a company's pages link and which links a quote backs
- Real components: AppShell, ClausePage, ContainedList, Tag, SelectableTag, ContentSwitcher, InlineNotification
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: the whole company as one map, a List or Map switch on the Wiki, type filters above; pressing a page dims the rest and lists its links below; on a phone the map gives way to one page's links | assumes: a reviewer wants the overview first; 98 links stay readable when grouped round their policies; sources hidden by default
- opt-2 | structure: one page at a time, its neighbours on a ring and its links listed beside, each with what it is and what backs it; pressing a neighbour moves the centre to it; on a phone the ring loses its labels and the list carries them | assumes: the way in is one page, starting from the topic "Getting money back"; a person checks a link by reading why it exists
- opt-3 | structure: no picture; the rule's own page gets a Connections section, links backed by a quote first, Canon's links after | assumes: the graph only matters when you are already looking at a rule; no new place in the nav
- opt-4 | structure: lanes for one topic, sources to rules to policies to what Canon built, so the chain from quote to inference reads left to right; on a phone each rule is one row with its sources above and policy below | assumes: provenance is the story; a topic is the unit worth drawing
Shared: today's links only, each tagged "Backed by a quote" (EXTRACTED: policy, replaced version, source, conflict) or "Canon's link" (INFERRED: a topic's list, a link in the plain words), drawn solid or dashed, with the same count line and legend

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, desktop and phone
- ClausePage | from: components/clause/ClausePage.tsx | states: Return window version 2 in force, with its earlier version
- ContainedList | from: node_modules/@carbon/react | states: default, grouped in two lists
- Tag | from: node_modules/@carbon/react | states: outline, warm gray
- SelectableTag | from: node_modules/@carbon/react | states: selected, not selected
- ContentSwitcher | from: node_modules/@carbon/react | states: second switch selected
- InlineNotification | from: node_modules/@carbon/react | states: info, low contrast

## Pick

- Pick: opt-4
- Shot: opt-4-arrival-desktop.png
- Shot: opt-4-focused-desktop.png
- Shot: opt-4-arrival-phone.png
- Source: stories/sketches/GraphView.stories.tsx
- Setting: lanes = Sources, Rules, Policies, What Canon built, left to right, for the topic "Getting money back"
- Setting: lines = solid for a link backed by a quote, dashed orange for Canon's link
- Setting: pressed page = its links drawn strong, every other page and line dimmed
- Setting: phone = one row per rule, its sources above and its policy below, no picture
