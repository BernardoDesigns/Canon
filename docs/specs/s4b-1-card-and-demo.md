# SPEC: S4b-1 card and demo

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers demo mode, the messages for a failed request that all of S4b shares, and two changes to the card. Live asking is S4b-2, and leaving and returning is S4b-3.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

The card

- [ ] The card reads open conflicts from the answer's own `conflicts`. The `openConflicts` prop is gone, and stories use the answer's conflicts.
- [ ] Every conflict the answer lists shows on the card. An answer that lists one never shows no marker.
- [ ] A conflict with both sides cited says "Sources disagree". A conflict with one side cited says "Another source disagrees". An answer that lists both kinds shows both markers.
- [ ] Every quote from a clause in a listed conflict carries the visible label "Conflicting". Neither side is styled, sized or worded as the winner.
- [ ] An escalated card shows no conflict marker.
- [ ] "Copy for a human" ignores results from older presses. A test presses twice before the first result arrives and lets the first settle last (F32).
- [ ] The copy message's height is held, so nothing below it moves on any press.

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

A request that doesn't work (shared with S4b-2)

- [ ] A server error or a lost connection shows its message, "Copy for a human" and "Ask again".
- [ ] Too many requests shows its message, "Copy for a human" and "Ask again". "Ask again" is disabled and shows the time left, then enables itself. With no wait given, the wait is 60 seconds.
- [ ] During that wait, picking another demo question is disabled too.
- [ ] An error the page doesn't recognize shows its message and "Copy for a human".
- [ ] "Copy for a human" copies the question, its date and what happened.
- [ ] "Ask again" resends the same question and date.
- [ ] In demo mode no message says whether a question was used, since none is counted.
- [ ] The countdown is announced when the wait starts and when it ends, not every second.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway: changing page or company in demo mode loses the card on screen, silently, because nothing is typed and every answer can be picked again. Keeping it is S4b-3.

## States to cover

- answered sources disagree
- answered another source disagrees
- answered several conflicts
- copied
- copy blocked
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
- server error
- network error
- too many requests
- too many requests wait over
- unknown error
- hover
- focus
- disabled

## Visual baseline

none, first build

The S4a card as it is on `main` is the baseline for the card itself. Its stories may change only in the conflict markers, the labels that go with them, and the held height of the copy message (S4b-1 only).

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. Picking a demo question is the happy path, and a server error is the error path. "Answered another source disagrees" and "answered several conflicts" have no recorded answer, so their stories are hand-made and say so in the code.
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
