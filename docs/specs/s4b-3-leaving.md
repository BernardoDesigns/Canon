# SPEC: S4b-3a leaving and returning

Status: shipped 2026-12-20, PR #55

## Goal

Someone who leaves the Ask page for another of the company's pages finds it as they left it when they come back: what they typed, what they are waiting for, or what they were reading.

Core task: You're halfway through asking how many days customers have to return something. Check something on another page, then come back and get your answer.
Core task done when: "Quoted from source"
Form after an edit: what was in the box and the date field on leaving, an edit that was never sent included, beside the last answer
Focus when gone: none, no new control comes or goes
Button version: keeping a page as it was is plain page state. Model needed for: nothing, build the button

## User and core tension

A support lead in the middle of a conversation with a customer, who checks the wiki halfway through a question. They want to lose nothing, but a question kept too long or in the wrong place could show to the wrong person or under the wrong company. Where the two pull apart, it is cleared.

Promises:

- a typed question is still there when I come back
  Check: `npm run test:storybook -- tests/storybook/leaving.spec.ts` | against: fake
  Kept when: "How many days do I have to return something?"
- leaving and returning never asks twice
  Check: `npm run test:storybook -- tests/storybook/leaving.spec.ts` | against: fake
  Kept when: "Asking…"
- one company's question never shows under another
  Check: `npm run test:storybook -- tests/storybook/leaving.spec.ts` | against: fake
  Kept when: "Ask Brightwater Labs a question."

## Acceptance criteria

Coming back to the same company's Ask page from Wiki, Review or Evals, by the menu or the browser's Back button

- [ ] A typed question and its date are in their fields and not sent. With no date picked, "Today" is the day the person comes back. announced: nothing | focus: stays
- [ ] When the date field held text that can't be read as a date, the date is the one the question was last sent with, or today if it was sent with none or never sent.
- [ ] A waiting question still says "Asking…" and then "Still working", counted from when it was sent. No second request is sent.
- [ ] When the answer arrived while they were away, it shows. announced: "Answer to: (question)", once | focus: stays
- [ ] When the question failed while they were away, its message and its buttons show. A wait after too many requests has kept counting. announced: the message, once | focus: stays
- [ ] An answer or a failure they had already seen is still there. announced: nothing | focus: stays
- [ ] After an answer, asking the same question with the same date still waits for a change.
- [ ] The daily limit's message is still there, with Ask off and "Copy for a person" beside it. It lifts when it would have if they had stayed.
- [ ] When the limit lifted while they were away, the message is gone, Ask works, the question is in the box, and "Today" is the new UTC day.
- [ ] The sign-in panel still holds their question. If they signed in from another tab meanwhile, the box is back with the question and its date in it, not sent.

What clears it

- [ ] The browser's own reload, closing the tab, and "Use another account" clear the question, what is waiting and what is on screen.
- [ ] "Reload page" and "Sign in" keep the question and its date, as they do now.
- [ ] Switching company clears it, silently until S4b-3b. An answer that arrives after the switch never shows under the other company, and switching back brings nothing back.
- [ ] Nothing new is saved in browser storage.

Everywhere

- [ ] The read-only demo is unchanged: its answer goes when someone leaves.
- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

## States to cover

- default
- empty
- least room
- selected | does not apply: nothing on this page is selected
- shortest content
- longest string
- typed question kept
- still waiting on return
- answer arrived while away
- failed while away
- answer kept
- failure kept
- daily limit kept
- daily limit lifted while away
- sign-in panel kept
- missing optional fields

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`). Covered by "longest string"
- Missing optional fields: no date picked, which shows "Today, (date) (UTC)". Covered by "missing optional fields"
- No list is shown
- Fixture source: the recorded answers in `lib/kb/fixtures/` and the replies in `stories/ask/LivePage.stories.tsx`

## Motion to cover

none, no motion

## Visual baseline

The "Ask/Live page" stories on `main`. Coming back looks the same as never having left.

Sketch: none, the layout does not change

## Out of scope and protected paths

Out of scope:

- The notice on switching company (S4b-3b, after a sketch round)
- The read-only demo
- Keeping a question across browser tabs, devices or a reload
- Saying on another page that an answer has arrived
- The other small fixes listed under Owed in `docs/atelier-status.md`
- Canon's own sign-in pages (their own ticket, before 1.0)
- Conversation history, streaming, and a cancel button
- New npm packages

New components: allowed, the AskKeepProvider that holds the question above the page and draws nothing (approved by Bernardo, 2026-12-20)

Protected paths. No file under these changes:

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

- G1 System fidelity
- G2 Types
- G3 Lint/format | exception: Canon has no eslint or prettier, and `npm run lint` checks the wiki
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene
- G10 Taste
- G11 Motion

G9: about 295 source lines (210 x 1.4). Stop and ask past 350.
Split: PR 1 keep the Ask page through other pages; PR 2 say what switching company cleared
Riskiest slice: a waiting question that outlives its page. Why riskiest: if it can't be held above the page, coming back would lose the answer or ask twice.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- `CHANGELOG.md` is updated under Unreleased
- A hand check in the real app in mock mode, run by Claude first: type a question, open Wiki, come back and ask it

## Open questions

none
