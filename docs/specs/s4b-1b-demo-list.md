# SPEC: S4b-1b demo list

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers demo mode: the list of recorded questions and the Ask page that shows it. The card and the shared messages are S4b-1a, live asking is S4b-2, and leaving and returning is S4b-3.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

The demo list

- [ ] In read-only demo mode, the Ask page shows a list of recorded questions and no question box or date picker. Outside demo mode, the Ask page is exactly as it was.
- [ ] Demo mode never asks anyone to sign in, in any state.
- [ ] Picking a question sends that question with its own date, and shows its recorded card and the day it was recorded.
- [ ] Picking a demo question never calls a model. A test proves it.
- [ ] Six questions show first, then "Show all". With six or fewer, there is no "Show all".
- [ ] The six are picked by one rule: any past date (an `as_of` before the day it was recorded), then any conflict, then the first three handoffs, then answers in recorded order. No question appears twice.
- [ ] A test pins that Brightwater's six include "Does every plan include a free lifetime upgrade to Enterprise?" and "What does the Remote Work Policy say about working from a different time zone?". They carry no label of their own.
- [ ] A question that names another company from the header's list is labelled as an isolation check, in words. There is one per company, and both hand off. This is a shortcut until the recorded data has an explicit marker.
- [ ] A question with no recording shows the S4a "not in the demo" card.
- [ ] A company with no recorded questions says so. A list that fails to load says why and offers "Load questions again", with the same countdown when the cause is too many requests.

A request that doesn't work (the messages are S4b-1a's)

- [ ] During the wait after too many requests, picking another demo question is disabled too.
- [ ] In demo mode no message says whether a question was used, since none is counted.
- [ ] "Ask again" resends the same question and date.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway: changing page or company in demo mode loses the card on screen, silently, because nothing is typed and every answer can be picked again. Keeping it is S4b-3.

## States to cover

- demo list loading
- demo list
- demo list show all
- demo list isolation check
- demo list empty
- demo list error
- demo answer loading
- demo answered
- demo answered past date
- demo handed off
- demo not in demo
- hover
- focus
- disabled

## Visual baseline

none, first build

The S4a card as it is on `main` is the baseline for the card itself. Its stories may change only in the conflict markers, the labels that go with them, and the held height of the copy message (S4b-1a only).

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- Changes to the card and the shared messages (S4b-1a), beyond using them
- The question box, date picker, waiting state and sign-in (S4b-2)
- Keeping answers when someone leaves, and the company-switch notices (S4b-3)
- Labels for the prompt-injection and unverified-reference questions (needs markers in locked files)
- Canon's own sign-in and "not on the list" pages (their own ticket, before 1.0)
- Everything under "Follow-ups for the next locked PR" in `docs/PLAN.md`, including the demo markers
- Follow-up questions, conversation history, streaming, and a cancel button
- Links from quotes to clause pages (S1), and approving or editing clauses (S6)
- Keeping questions across browser tabs, devices or a reload
- A cap on failed attempts per person (before hosting)
- New npm packages

Protected paths. No file under these changes. The page may import types from `lib/kb/types`, and may read `demoMode()` and the session on the server:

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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. Picking a demo question is the happy path, and a server error is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). Demo mode is the feature flag: with it off, the Ask page is exactly as before.
- G10 Taste

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook` pass
- Recorded eval runs are unchanged, and `.claude/lane-rules.json` is identical to `main`
- `CHANGELOG.md` is updated under `[Unreleased]`
- The owner checks demo mode for both companies in the real app before merging, at no cost

## Open questions

None.
