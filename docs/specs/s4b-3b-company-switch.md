# SPEC: S4b-3b the notice on switching company

## Goal

Someone who switches company while a question has no answer yet is told, once, what the switch cleared, on whichever page they land.

Core task: You've typed half a question for one company and realise it's meant for the other. Switch to the other company and find out what happened to what you typed.
Core task done when: "Your typed question was cleared when you switched company."
Form after an edit: none, the box is empty after a switch
Focus when gone: the notice goes when its close button is pressed, focus lands on the page's main area
Button version: a notice with fixed words is plain page state. Model needed for: nothing, build the button

## User and core tension

A support lead who works for two companies and switches between them mid-question. They need to know their question is gone, but a notice that says too much, or comes back, could carry one company's business into the other's pages. Where the two pull apart, it says less.

Promises:

- one company's question never shows under another
  Check: `npm run test:storybook -- tests/storybook/company-switch.spec.ts` | against: fake
  Kept when: "Ask Brightwater Labs a question."
- switching company says so whenever an unanswered question is lost
  Check: `npm run test:storybook -- tests/storybook/company-switch.spec.ts` | against: fake
  Kept when: "Your typed question was cleared when you switched company." + "The question you were waiting on was dropped. It may still use one of today's questions."

## Acceptance criteria

- [ ] After switching company with an unanswered question in the box, the page you land on shows "Your typed question was cleared when you switched company." above its title. announced: the notice, once | focus: stays
- [ ] That covers a question never sent, one that failed, one stopped by the daily limit, one held by the sign-in panel, and an answered one that was since edited.
- [ ] If a question was still waiting, it says "The question you were waiting on was dropped. It may still use one of today's questions." instead. Only ever one notice shows. announced: the notice, once | focus: stays
- [ ] No notice shows when the box was empty, held only a date, or held a question already answered and not edited.
- [ ] It works the same on Ask, Wiki, Review and Evals, and when the browser's Back button changes the company, held by one test.
- [ ] It stays until it is closed, another page is opened, the company is switched again or the page is reloaded. It never comes back.
- [ ] Closing it puts the focus on the page's main area. announced: nothing | focus: the page's main area
- [ ] The notice never includes the question or a company's name.
- [ ] An answer that arrives after the switch never shows, and changes nothing in the notice. announced: nothing | focus: stays
- [ ] The read-only demo is unchanged, and nothing new is saved in the browser.
- [ ] It works by keyboard alone, with no sideways scroll at 375px.

## States to cover

- default
- waiting question dropped
- landed on Wiki
- above the sign-in panel
- focus
- closed
- empty
- least room
- shortest content
- selected | does not apply: nothing here can be selected

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

The "Ask/Live page" and "Shell/App shell" stories on `main`, with the notice above the page's title.

Sketch: docs/sketches/company-switch/

## Out of scope and protected paths

Out of scope:

- The words of the two messages, which were agreed on 2026-12-20
- Keeping a question for when someone switches back
- A warning before switching
- The focus lost when a menu link is pressed, and the other small fixes under Owed in `docs/atelier-status.md`
- The read-only demo
- New npm packages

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

G9: about 210 source lines (150 x 1.4). Stop and ask past 350.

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
- The sketch's stories, `stories/sketches/CompanySwitch.stories.tsx`, are removed
- A hand check in the real app in mock mode, run by Claude first: type a question, switch company on Ask and on Wiki, and read the notice

Build note: the notice has to be held where a switch of company doesn't reset it. A part that does this is named here as the switch notice provider, and the notice itself as the switch notice.

## Open questions

- The core task's wording, the tension, the test strings and the out of scope list are Claude's recommendations, not yet confirmed. Owner: Bernardo, by merging this SPEC.
