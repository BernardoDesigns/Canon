# Sketch: clause-plain-words

## Inputs

- User: someone who just got an answer and wants to check it before relying on it
- Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo
- Options: 3
- Finish: polished
- Surface: the plain words on the clause page, once it shows the other wording under the quote
- Real components: AppShell
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-2 | structure: the quote first, the plain words under it, then the other wording | assumes: the plain words belong to the quote above them; a reader looks at the evidence before the meaning
- opt-5 | structure: any warning first, then the plain words as the lead, then "The evidence" with the quote and the other wording | assumes: a warning must come before any summary; the plain words get larger text and a blue edge
- opt-6 | structure: the plain words as the lead right under the title, then any warning, then "The evidence" with the quote and the other wording | assumes: the meaning comes first and the warning reads as part of the evidence; the plain words get larger text and a blue edge
Shared: the same title, status, quote, other wording with its marks, and policy

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Wiki open, desktop and phone

## Pick

- Pick: opt-6
- Shot: opt-6-versions-desktop.png
- Shot: opt-6-versions-phone.png
- Shot: opt-6-sources-desktop.png
- Shot: opt-6-sources-phone.png
- Source: stories/sketches/PlainWords.stories.tsx
- Setting: plain words = the lead, larger text, with a blue edge and the AI label
- Setting: order = title and status, plain words, any warning, then "The evidence" with the quote and the other wording
- Setting: motion = opt-m3, the evidence rises in under the plain words: 240ms, after 150ms, 16px, cubic-bezier(0.2, 0, 0.38, 0.9), off for reduced motion
