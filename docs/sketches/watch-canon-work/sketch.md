# Sketch: watch-canon-work

## Inputs

- User: someone with a link and two minutes, such as a person hiring a designer, who types a question to test Canon
- Arrives from: Ask, having just pressed Ask, not signed in
- Options: 3
- Finish: polished
- Surface: the wait between a question and its answer
- Real components: AnswerCard
- Look: Carbon's colors, type and spacing, not the running components
- Kind: interactive
- Sheet: sheet.png

## Life

- Arrive: the question as a heading and "Searching 39 rules" | next: wait | feels: curious
- Empty | does not happen: a question was just asked
- First | does not happen: the first question looks like every other
- Crowded: eight long rules, taller than a phone | next: scroll | feels: thorough
- Broken: the steps go and the question is back in its box with why | next: ask again | feels: safe
- Return: the answer, with nothing played again | next: open a quote | feels: calm
Hardest: Crowded, because the rules are taller than the screen when they fold away

## Jobs

- The rules it reads | job: show the evidence before the answer rests on it | also on: none | never: shows a rule Canon didn't pick
- The count line | job: say how much was searched, read and quoted | also on: hand-offs | never: a number that wasn't counted

## Options

- opt-1 | structure: four steps in a list, ticked off one by one | assumes: seeing that Canon works is enough
- opt-2 | structure: the rules Canon picked, then only the quoted one, under the answer | assumes: the rules can be read, or skipped, in a few seconds
- opt-3 | structure: the bookshelf, where eight books slide up and one comes out | assumes: a picture with no names still explains itself
Shared: one real question, its real answer and the real rules, with made-up timing

## Existing UI

- AnswerCard | from: components/answer/AnswerCard.tsx | states: answered with one quote

## Pick

- Pick: opt-2
- Shot: reading-desktop.png | stop: Arrive
- Shot: reading-phone.png | stop: Crowded
- Shot: answered-desktop.png | stop: Return
- Shot: answered-phone.png | stop: Return
- Faked: Broken | not drawn, described in the SPEC
- Source: sketch.html
- Setting: time between rules = 110 ms
- Setting: time to fold away = 400 ms
