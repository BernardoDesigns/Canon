# Sketch: documents

## Inputs

- User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
- Arrives from: Ask, the page they land on after signing in, signed in
- Options: 3
- Finish: polished
- Surface: adding documents, watching them being read, and the first question, on desktop and phone
- Real components: AppShell, EmptyState, AnswerCard, Shelf
- Look: hand-drawn with Carbon's colors, type and spacing, not the running components
- Kind: flat
- Sheet: options.png

## Options

- opt-1 | structure: on Ask, the empty bookshelf is the place to drop documents, and each policy found becomes a book | assumes: most people do this once, on a wide screen
- opt-2 | structure: a Documents page in the nav, with a drop box above a list that shows each file's progress | assumes: people come back to add newer versions
- opt-3 | structure: on Ask, a list of questions that open one by one as documents answer them | assumes: every company has questions prepared for it
Shared: six sample documents for a made-up climbing gym, two that disagree and one scan that can't be read

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: the header and left nav, with Documents added
- EmptyState | from: components/shell/EmptyState.tsx | states: Wiki, Review and Evals with no documents
- AnswerCard | from: components/answer/AnswerCard.tsx | states: a question handed to a person
- Shelf | from: components/ask/Shelf.tsx | states: filling as documents are read, and full

## Pick

- Pick: opt-2
- Shot: pick-empty.png
- Shot: pick-reading.png
- Shot: pick-ready.png
- Shot: pick-phone.png
- Shot: ask-empty.png
- Shot: asked-with-no-documents.png
- Shot: not-covered.png
- Source: options.png
- Settings: none
