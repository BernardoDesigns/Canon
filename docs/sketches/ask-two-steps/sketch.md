# Sketch: ask-two-steps

## Inputs

- User: a support lead in the middle of a conversation with a customer, who needs an answer they can check before relying on it
- Arrives from: the menu's Ask link, signed in, with nothing asked yet. A demo visitor arrives with no sign-in, on the list of recorded questions
- Options: 3
- Finish: polished
- Surface: the Ask page
- Real components: AppShell, LiveAsk, DemoList, AnswerCard, ClausePanel, ClausePage
- Look: structure only
- Kind: interactive
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: the question first, then only its answer with all of its quotes under it | assumes: the other sections are reached from step 2 by going back; the menu button stays on a phone
- opt-2 | structure: the question first, then only its answer with one quote at a time and Previous and Next | assumes: hiding one side of a disagreement while the other is read is acceptable
- opt-3 | structure: the question first, then only its answer with its quotes folded to rows that open | assumes: a press to read each quote is acceptable
Shared: step 1 has the left nav, step 2 has none, and a link goes back from step 2 to step 1

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: the Ask section open, desktop and phone
- LiveAsk | from: components/ask/LiveAsk.tsx | states: empty, question typed, waiting
- DemoList | from: components/ask/DemoList.tsx | states: the first six questions
- AnswerCard | from: components/answer/AnswerCard.tsx | states: answered with sources that disagree, handed off
- ClausePanel | from: components/clause/ClausePanel.tsx | states: open beside the answer
- ClausePage | from: components/clause/ClausePage.tsx | states: opened from a quote on a phone

## Pick

- Pick: opt-1
- Shot: opt-1-full-step-1-desktop.png
- Shot: opt-1-full-step-1-phone.png
- Shot: opt-1-full-step-2-desktop.png
- Shot: opt-1-full-step-2-phone.png
- Shot: opt-1-handoff-desktop.png
- Shot: opt-1-handoff-phone.png
- Shot: opt-1-clause-desktop.png
- Shot: opt-1-clause-phone.png
- Shot: opt-1-demo-step-1-desktop.png
- Shot: opt-1-demo-step-1-phone.png
- Source: opt-1.html
- Setting: least width of a quote before two sit side by side = 20rem
