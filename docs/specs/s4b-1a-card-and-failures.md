# SPEC: S4b-1a card and failure messages

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers two changes to the card, and the messages for a failed request that all of S4b shares, in Storybook only. The demo list is S4b-1b and its page S4b-1c, live asking is S4b-2, and leaving and returning is S4b-3.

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

A request that doesn't work (shared with S4b-1b and S4b-2)

- [ ] A server error or a lost connection shows its message, "Copy for a human" and "Ask again".
- [ ] Too many requests shows its message, "Copy for a human" and "Ask again". "Ask again" is disabled and shows the time left, then enables itself. With no wait given, the wait is 60 seconds.
- [ ] An error the page doesn't recognize shows its message and "Copy for a human".
- [ ] "Copy for a human" copies the question, its date and what happened.
- [ ] "Ask again" resends the same question and date.
- [ ] The countdown is announced when the wait starts and when it ends, not every second.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway doesn't apply: nothing here can be typed or lost, and no app page uses it yet.

## States to cover

- answered sources disagree
- answered another source disagrees
- answered several conflicts
- copied
- copy blocked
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

The S4a card as it is on `main` is the baseline for the card itself. Its stories may change only in the conflict markers, the labels that go with them, and the held height of the copy message (S4b-1a only).

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- The demo list, the Ask page, and everything about demo mode (S4b-1b and S4b-1c)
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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. A request that is asked again and answered is the happy path, and a server error is the error path. "Answered another source disagrees" and "answered several conflicts" have no recorded answer, so their stories are hand-made and say so in the code.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). One-time exception, given by the owner on 2026-11-24: up to 475 source lines. The build came to 435, and 470 after the review's fixes, and the overage is finishing work (keyboard focus, countdown announcements, the double-press guard), not squeezing. Exception: no feature flag. No app page uses the card or the messages yet, so the app is exactly as it was.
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
