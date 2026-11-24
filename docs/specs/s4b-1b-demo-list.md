# SPEC: S4b-1b demo list

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers the list of recorded questions, in Storybook only. The Ask page that shows it and the answer to the one picked are S4b-1c, the card and the shared messages are S4b-1a, live asking is S4b-2, and leaving and returning is S4b-3.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

The demo list

- [ ] Six questions show first, then "Show all". With six or fewer, there is no "Show all".
- [ ] The six are picked by one rule: any past date (an `as_of` before the day it was recorded), then any conflict, then the first three handoffs, then answers in recorded order. No question appears twice on the same date.
- [ ] When the same words are recorded on two dates, both are in the first six, side by side, the earlier date first, each labelled with its date. It is the same question with a different rule in force, which is the point of showing it.
- [ ] A test pins that Halden's list starts with "How many days do I have to return something?" as of January 10, 2026, then as of November 22, 2026.
- [ ] A test pins that Brightwater's six include "Does every plan include a free lifetime upgrade to Enterprise?" and "What does the Remote Work Policy say about working from a different time zone?". They carry no label of their own.
- [ ] A question that names another company from the header's list is labelled as an isolation check, in words. There is one per company, and both hand off. This is a shortcut until the recorded data has an explicit marker.
- [ ] A company with no recorded questions says so. A list that fails to load says why and offers "Load questions again", with the same countdown when the cause is too many requests.

Demo mode (shared with S4b-1c)

- [ ] Demo mode never asks anyone to sign in, in any state.
- [ ] In demo mode no message says whether a question was used, since none is counted.
- [ ] If the API says signed out, not on the list or limit reached in demo mode, the message says the demo has ended and to reload the page, instead of passing that on.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway doesn't apply: nothing here can be typed or lost, and no app page uses it yet.

## States to cover

- demo list loading
- demo list
- demo list show all
- demo list isolation check
- demo list empty
- demo list error
- hover
- focus
- disabled

## Visual baseline

none, first build

The S4a card as it is on `main` is the baseline for the card itself. Its stories may change only in the conflict markers, the labels that go with them, and the held height of the copy message (S4b-1a only).

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- The Ask page, sending a question, and its answer (S4b-1c)
- Changes to the card (S4b-1a). The shared messages and "Ask again" may change only so the list can use the same words and countdown, and look and behave as before on a question
- Stacking the failure buttons full-width on phones (logged as a later)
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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. A list that loads and shows all is the happy path, and a list that fails to load, then loads, is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). Estimated at about 345 from finished pieces. If it would pass 400, the first cut is the list that fails to load, which moves to S4b-1c. Exception: no feature flag. No app page uses the list yet, so the app is exactly as it was.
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
- The owner looks at the new stories in Storybook before merging. There is nothing to check in the real app until S4b-1c

## Open questions

None.
