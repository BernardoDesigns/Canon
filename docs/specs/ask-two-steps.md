# SPEC: the Ask page in two steps

Status: shipped 2026-12-22, PRs #82 and #83

## Goal

Someone asks or picks a question first, and then sees only that question's answer with all of its quotes, instead of everything on one page.

Core task: Find out how long a refund takes, see whether the company's documents agree, then go back to ask something else.
Core task done when: "Your question"
Form after an edit: the words in the box and the date, an edit made between two tries included
Focus when gone: the box and Ask go when an answer opens, focus lands on the answer; Ask another question goes when step 1 is back, focus lands in the question box
Button version: the two steps are plain page state. Model needed for: nothing, build the button

## User and core tension

User: a support lead in the middle of a conversation with a customer, who needs an answer they can check before relying on it
Arrives from: the menu's Ask link, signed in, with nothing asked yet. A demo visitor arrives with no sign-in, on the list of recorded questions

They want one thing on the screen at a time, but an answer whose sources disagree needs both sources in view.

Promises:

- you do need to see the two next to each other
  Check: `npm run test:storybook -- tests/storybook/ask-steps.spec.ts` | against: fake
  Kept when: "Quoted from source"
- the user has to select something before they see the queue
  Check: `npm run test:storybook -- tests/storybook/ask-steps.spec.ts` | against: fake
  Kept when: "Your question"

## Acceptance criteria

Step 1, the question

- [ ] The left nav shows. The full app has the text box, date and Ask. The demo has its question list and the line saying why you can't type.
- [ ] While Canon works, the person stays on step 1 with "Asking…". Failures, the daily limit and signing in also show there.
- [ ] In the demo, loading and failures show above the list, so they are seen without scrolling.

Step 2, the answer

- [ ] An answer, or "No clause settles this question", opens step 2 at the top of the page. It has no left nav, box or list. On a phone the menu button stays.
- [ ] Quotes sit side by side when each has at least 20rem (320px), and stack when they don't.
- [ ] A quote still opens the clause panel, or the clause's page on a phone, and closing it returns the person to that quote.
- [ ] A screen reader hears "Answer to: (question)" once. The answer's title is the page's main heading. announced: "Answer to: (question)", once | focus: goes to the answer

Going back

- [ ] "Ask another question" returns to the box with the question and date still there. In the demo, "All questions" returns to the list. announced: nothing | focus: in the box, or on the question picked in the demo
- [ ] The browser's Back button and a phone's back swipe do the same, instead of leaving Ask.
- [ ] Pressing Ask on the same question and date reopens the answer already there. It sends nothing and uses none of the 25 daily questions.
- [ ] Leaving for Wiki and coming back returns to the step the person was on. Switching company starts at step 1.

Everywhere

- [ ] It works by keyboard alone, doesn't scroll sideways at 375px, and uses only Canon tokens and Carbon components. The step change has no animation.

## States to cover

- default
- empty
- least room
- selected | does not apply: nothing on either step stays selected
- shortest content
- longest string
- waiting
- not answered
- daily limit
- signed out
- low confidence tag
- sources disagree
- no clause settles it
- one item
- many items
- clause open
- back on step 1
- same question again
- returned from another page
- company switched
- demo list
- demo loading
- demo failed

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`). Covered by "longest string"
- Counts: 0 covered by no clause settles it: an answer with no quote is always handed to a person; 1 and many, where many means 4 quotes, the most in the data
- Fixture source: the recorded answers in `lib/kb/fixtures/` and the replies in `stories/ask/LivePage.stories.tsx`

## Motion to cover

none, no motion

## Visual baseline

The picked sketch, and the "Ask/Live page" and "Ask/Demo page" stories on `main` for what doesn't change.

Sketch: docs/sketches/ask-two-steps/

## Out of scope and protected paths

Out of scope:

- The Review queue (S5) and the Wiki
- What an answer card says, and the wording of failures, the daily limit and signing in
- Keeping a question across a reload, tabs or devices
- A list of earlier questions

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

G9: about 300 source lines (215 x 1.4) for the larger PR. Stop and ask past 350.
Split: PR 1 the full app's two steps; PR 2 the read-only demo's two steps
Riskiest slice: the full app's two steps. Why riskiest: Back, leaving, failures and sign-in all already keep state on this page.

Until PR 2, the demo keeps its current layout.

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

## Open questions

- Six states carry the gate's names instead of the ones Bernardo agreed to on 2026-12-22, for the same states: "waiting" was pending, "not answered" was failed, "low confidence tag" was low confidence, "no clause settles it" was out of scope, "one item" was one quote and "many items" was four quotes. Owner: Bernardo
