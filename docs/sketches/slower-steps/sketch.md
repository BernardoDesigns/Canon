# Sketch: slower-steps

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

- Arrive: the question as a heading and one line with the step, spinning | next: wait | feels: curious
- Empty | does not happen: a question was just asked
- First | does not happen: the first question looks like every other
- Crowded: eight long rules that spin at once, taller than a phone | next: scroll | feels: thorough
- Broken: the rules go and the question is back in its box with why | next: ask again | feels: safe
- Return: the answer with its sources closed, and nothing played again | next: open the sources | feels: calm
Hardest: Crowded, because eight spinners at once can look like noise

## Jobs

- The step line | job: say what Canon does now | also on: none | never: names a step that isn't happening
- The rules | job: show that Canon reads several things at once, and which | also on: none | never: shows a check before Canon started to read

## Options

- opt-1 | structure: a row for each of the four steps that spins and then gets a check, with the picked rules under them | assumes: a true check earns more trust than more movement
- opt-2 | structure: one line for the step, and the eight rules spin at once and get their checks in no order | assumes: seeing Canon read many things at once is what earns trust
- opt-3 | structure: both, the four rows and the spinning rules under them | assumes: nobody minds that the rules start further down
Shared: one real question, the real rules and the real closed card, with the AI's writing time set to 3 seconds

## Existing UI

- AnswerCard | from: components/answer/AnswerCard.tsx | states: answered, sources closed

## Pick

- Pick: opt-2
- Shot: arrive-desktop.png | stop: Arrive
- Shot: reading-desktop.png | stop: Crowded
- Shot: reading-phone.png | stop: Crowded
- Shot: answered-desktop.png | stop: Return
- Shot: answered-phone.png | stop: Return
- Faked: Broken | not drawn, it stays as it is today
- Source: sketch.html
- Setting: search, pick and check = 1.2 s each, at least
- Setting: read and write = 3.6 s, at least
- Setting: a rule is done = 0.7 to 3.5 s after the reading starts, in no order
