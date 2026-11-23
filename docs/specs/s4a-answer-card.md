# SPEC: S4a answer card

## Goal

Someone who asked a company's knowledge base a question gets a card they can trust at a glance: the answer, the exact clauses it rests on, how old those clauses are, whether the sources disagree, and a clear handoff when the system won't answer.

## User and core tension

A support lead checking an answer before pasting it to a customer. They want speed, but a confident wrong answer costs more than a slow right one. The evidence has to be as easy to read as the answer, without burying it. If the two pull apart, evidence wins.

## Acceptance criteria

Answer

- [ ] The order is always question, "Sources disagree" marker (only when there is one), answer, quotes.
- [ ] The answer sits in a Carbon Tile with the AI label and AI layer. The quotes and the "Sources disagree" marker sit outside it, with no AI styling.
- [ ] No confidence tag when confidence is high. Medium and low show a tag with the word.
- [ ] The AI label opens by mouse, touch and keyboard, closes with Escape, and its popover fits inside a 375px wide screen. It shows the model, the grounding result and number of attempts, confidence, the clauses the model was given, the as-of date, tokens and cost.
- [ ] If the mock provider answered, the popover says "Mock answer, no model was called" instead of a model name.

Quotes

- [ ] Quotes are numbered in the order the engine returns them. The answer text has no markers.
- [ ] Each quote is shown character for character, in quote styling (the theme's `quoteSurface` and `quoteBorder`), with the visible label "Quoted from source".
- [ ] Each quote shows its clause name and version as plain text, worked out from the clause id ("Returns window, version 2"), and its full source path. No link and no section.
- [ ] Each quote shows its effective-from date and its age in days on the as-of date. Over 365 days it uses the warning style plus a word or an icon, never color alone.
- [ ] Age wording has separate phrasings for many days, one day and zero days (conventions C1).

Sources disagree

- [ ] When two or more different cited clauses belong to the same open conflict, the card shows a visible "Sources disagree" marker with those words, as a Carbon tag or inline notification. The meaning never depends on color alone.
- [ ] Every quote from a clause in that conflict carries a visible label with the word "Conflicting". Quotes from other clauses don't.
- [ ] Neither conflicting quote is styled, sized or worded as the winner, and they stay in the engine's order.
- [ ] With no shared open conflict there is no marker and no "Conflicting" label, including when two quotes come from one clause or only one side of a conflict is cited.
- [ ] Open conflicts come in as a prop (conflict id, title and the clause ids it is between). The card never guesses a conflict from the answer's wording or its confidence.

As-of date

- [ ] If the as-of date isn't today, past or future, the card always shows "Answering as of January 10, 2026" (with its own date), on answered and escalated cards alike. If it is today, there is no label. "Today" is a prop, so screenshots don't change overnight.

Escalation

- [ ] An escalated card shows no answer text, no quotes, no confidence tag and no "Sources disagree" marker. It shows a title, the question, the reason and a "Copy for a human" action.
- [ ] The title matches the cause: no clause answers the question, the answer failed its grounding check, the daily budget is used up, or the question isn't in the demo. Each cause has its own title.
- [ ] The AI label and AI layer appear on the reason only when the model wrote it. Text written by Canon's own code has none.
- [ ] "Copy for a human" copies the question, the as-of date and the reason, then confirms it. If copying is blocked, the card says so and the text stays selectable.

Everywhere

- [ ] No sideways scroll at 375px, including with the longest source path.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] The card takes an answer as a prop. It fetches nothing, and imports nothing that runs from `engine/`, `auth/` or `lib/kb/server`. Type-only imports from `lib/kb/types` are fine.
- [ ] Every story uses recorded fixture answers where one exists. A state with none uses a hand-made answer whose name in the code says it is hand-made. "Answered sources disagree" uses the recorded Halden refund answer ("How long does it take to get my refund after you receive my return?") and the two clause ids from the fixture index's `halden-goods/conflicts/refund-timing` page. The fixture index doesn't record that the conflict is open, so the story states that by hand and says so.

Leaving midway doesn't apply: nothing on the card can be typed or lost.

## States to cover

- answered
- answered multiple citations
- answered sources disagree
- answered medium confidence
- answered old policy
- answered mock
- explainability open
- as of past date
- as of future date
- escalated no clause
- escalated failed check
- escalated daily budget
- escalated not in demo
- copied
- copy blocked
- hover
- focus

## Visual baseline

none, first build

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- The Ask page and everything on it: question box, date picker, thinking, request errors, signed out, demo question list (S4b)
- Links from a quote to its clause page (S1)
- Where the app gets open conflicts from (see Open questions)
- Superscripts or any sentence-to-quote matching
- Conversation history, follow-up questions and streaming
- Resolving a conflict, or editing or approving clauses (S6)
- New npm packages

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
- `lib/kb/`
- `raw/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity. Canon has no Storybook component lookup, so the manifest is the exports of `@carbon/react` 1.121.0 plus Canon's `components/`.
- G2 Types
- G3 Lint/format. Exception: Canon has no eslint or prettier. `npm run lint` checks the wiki and must still pass.
- G4 Tests. Today's Storybook test doesn't check that a story's interactions pass, so every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Copied is the happy path and copy blocked is the error path. Plain logic (clause name, age, escalation cause, conflict matching, as-of label) gets unit tests.
- G5 Accessibility
- G6 Visual
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. Exception: no feature flag. No app page uses the card yet, so the app is exactly as it was.
- G10 Taste

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Before S4b: how does the app learn which conflicts are open? The responder knows while it answers, but the answer it returns doesn't say, and the index drops the conflict page's `between` and `resolution` fields. The likely fix is a small change in the locked engine, in its own PR, with no model call. Doesn't block S4a. Owner: Bernardo.
