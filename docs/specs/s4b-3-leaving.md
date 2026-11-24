# SPEC: S4b-3 leaving and returning

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket keeps what someone typed, is waiting for or is reading when they leave the page and come back, and says so when switching company clears it. The card is S4b-1a, the demo list and its page are S4b-1b and S4b-1c, and live asking is S4b-2.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

Leaving

- [ ] Every row of this table holds.

| Leaving by | Typed, not sent | Waiting for an answer | Answer on screen |
|---|---|---|---|
| Another tab (Wiki, Review, Evals) and back | Kept, with its date | Kept: still thinking, or the answer if it arrived | Kept |
| Switching company | Discarded, with a notice | Discarded, with a notice. A late answer never shows under the other company | Discarded, no notice |
| Going to sign in and back | Kept | Doesn't apply | Discarded |
| Reload or closing the tab | Discarded | Discarded, and it may still use a question | Discarded |

- [ ] Coming back to a waiting question sends no second request.
- [ ] A waiting question that fails while someone is away shows its message when they return.

Switching company

- [ ] With a question typed and not sent, the page they land on says once: "Your typed question was cleared when you switched company."
- [ ] With a question waiting, it says once: "The question you were waiting on was dropped. It may still use one of today's questions."
- [ ] Neither notice repeats the question or names a company, and only one can show. Each is announced once.
- [ ] With nothing typed or waiting, there is no notice. An answered question left unedited in the box isn't typed. Edited, or with its date changed, it is.
- [ ] Switching there and back brings nothing back.

Signing in

- [ ] The question and its date are kept in that browser tab only, under its company, and removed once they are back in the box. They are never sent on their own.
- [ ] They come back only on the same company's Ask page. A question kept for one company never shows under another.
- [ ] An email link that opens a new tab doesn't carry the question. That is on purpose: keeping it across tabs would leave questions on a shared computer.
- [ ] With browser storage blocked, signing in still works and the question is lost.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

## States to cover

- typed question kept
- still waiting on return
- answer arrived while away
- answer kept
- question kept through sign-in
- typed question cleared notice
- waiting question dropped notice
- hover
- focus

## Visual baseline

none, first build

The S4a card as it is on `main` is the baseline for the card itself. Its stories may change only in the conflict markers, the labels that go with them, and the held height of the copy message (S4b-1a only).

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- Changes to the card and the shared messages (S4b-1a) and the demo list and its page (S4b-1b and S4b-1c), beyond keeping what they show
- New ways to ask, and new blocked states (S4b-2)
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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. A question kept across tabs is the happy path, and a waiting question that fails while away is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). Exception: no feature flag. It changes only what happens when someone leaves the Ask page.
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
- The owner types a question, lets the session end, signs in and finds it in the box, in the real app in mock mode, before merging, at no cost

## Open questions

None.
