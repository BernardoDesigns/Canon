# Sketch: clause-page

## Inputs

- User: someone who just got an answer and wants to check it before relying on it
- Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo
- Options: 5
- Finish: polished
- Surface: the clause page someone opens from a quote on an answer, to check it
- Real components: AppShell, AnswerCard
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: one column in reading order, the quote first, then plain words, source, versions and policy | assumes: the reader scrolls for the source and the versions when the page is long; it is a page of its own with its own address
- opt-2 | structure: the quote and plain words on the left, the source, versions and policy beside them | assumes: both halves fit on one laptop screen; on a phone it is one column, like opt-1; it is a page of its own with its own address
- opt-3 | structure: a panel beside the answer, which stays on screen, with no page change | assumes: links from anywhere else still need a page of its own later; on a phone it covers the answer; `@carbon/react` has no such panel, so Canon builds it or takes SidePanel from IBM's `@carbon/ibm-products`
- opt-4 | structure: opt-3's panel on a wide screen and opt-2's page on a phone, drawn after the owner asked for that mix | assumes: the same clause has an address of its own, which the phone opens; the panel's source is settled in the SPEC
- opt-5 | structure: opt-4, with the wording to compare against in full under the quote, the other source's or the version before or after | assumes: one other wording is enough; the conflict page may then not be needed
Shared: the content and its words, a warning above the quote when the rule ended or another source disagrees, and an AI label on the plain words

The User and Arrives from lines were agreed on 2026-12-20, before the first sketch, and written here after the round, when Atelier began to ask for them (U49).

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, Ask open, desktop and phone
- AnswerCard | from: components/answer/AnswerCard.tsx | states: an answer as of today, an answer for a past date, sources disagree

## Pick

- Pick: opt-5
- Shot: opt-5-marked-conflict-desktop.png
- Shot: opt-5-marked-conflict-phone.png
- Shot: opt-5-marked-replaced-desktop.png
- Shot: opt-5-marked-replaced-phone.png
- Shot: opt-5-marked-current-desktop.png
- Shot: opt-5-marked-current-phone.png
- Source: stories/sketches/ClausePage.stories.tsx
- Setting: the two wordings = stacked at every width, so the panel stays 30rem wide
- Setting: differences = marked, word by word between versions, and by the two values in the conflict's title between sources
- Setting: Source and Versions sections = shown only when there is no other wording to compare
