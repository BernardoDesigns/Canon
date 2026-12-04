# SPEC: S4b-1c demo page

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers the Ask page in demo mode: the list on the page, a list that fails to load, sending the question picked, and its recorded answer. The list is S4b-1b, the card and the shared messages are S4b-1a, live asking is S4b-2, and leaving and returning is S4b-3.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

The demo page

- [x] In read-only demo mode, the Ask page shows a list of recorded questions and no question box or date picker. Outside demo mode, the Ask page is exactly as it was.
- [x] Picking a question sends that question with its own date, and shows its recorded card and the day it was recorded.
- [x] Picking a demo question never calls a model. A test proves it.
- [x] A question with no recording shows the S4a "not in the demo" card.
- [x] Picking a question moves the focus to the answer, and brings it into view unless the reader has moved on.
- [x] How loading the list ends is announced to a screen reader, not only that it started: the questions are here, there are none, or they didn't load. Each is announced once, and none moves the focus. Built in #34, in Storybook; check it again on the page.
- [x] A question reached by keyboard, forwards or backwards, is never hidden behind the app's fixed header.

A request that doesn't work (the messages are S4b-1a's)

- [x] A list that fails to load says why and offers "Load questions again", with the same countdown when the cause is too many requests. The exception is when the demo has ended: "Reload page" takes its place (see Demo mode below). Built in #34.
- [x] During the wait after too many requests, picking another demo question is disabled too.
- [x] "Ask again" resends the same question and date.

Demo mode (shared with S4b-1b)

- [x] Demo mode never asks anyone to sign in, in any state.
- [x] In demo mode no message says whether a question was used, since none is counted.
- [x] If the API says signed out, not on the list or limit reached in demo mode, the message says the demo has ended and to reload the page, instead of passing that on. On the list, "Reload page" takes the place of "Load questions again" (built in #34).
- [x] On a question too: when the demo has ended, "Reload page" takes the place of "Ask again". It is always enabled, with no countdown, as on the list. It is announced once, through the question's existing failure alert. Focus goes where any outcome's would: to the result after a pick, and after "Ask again" it stays on the same button, which now says "Reload page".

Everywhere

- [x] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [x] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [x] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway: changing page or company in demo mode loses the card on screen, silently, because nothing is typed and every answer can be picked again. Keeping it is S4b-3.

## States to cover

- demo list error (its stories are in `main` from #34; the page adds one with the list failed on the page)
- demo answer loading
- demo ended on a question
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

- Changes to the card (S4b-1a), beyond using it. The list (S4b-1b) may change only to say why it failed and to announce how loading ended. Which questions show, their order and their labels stay as they are. The shared messages and "Ask again" may change only so the list can use the same words and countdown, and look and behave as before on a question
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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. Picking a demo question is the happy path, and a server error is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). S4b-1c is two PRs. The list that fails to load merged first as #34, at 298 source lines against about 140 estimated, because it edited merged code and was priced as new. This PR is the page, estimated on 2026-12-04 at about 255 from finished pieces, with every edit to merged code priced at both sides of the diff (insertions plus deletions). Under 350, so it stays one PR. Demo mode is the feature flag: with it off, the Ask page is exactly as before.

  | Piece | Lines | Compared with |
  |---|---|---|
  | The app page: reads demo mode on the server, or keeps the empty state | 30 | today's page, 12, all replaced |
  | The list beside the answer: picking sends the question and its date, disabled during a wait | 85 | `DemoList` 187, `useAsk` 43 |
  | Focus on the answer, into view unless the reader moved on, and the recorded day | 55 | `AskOutcome` 45, edited at both sides |
  | "Reload page" on a question when the demo has ended | 35 | `demo.ts` ended mapping, `RetryButton`, `FailedRequest`, `DemoList`'s `RELOAD` moved |
  | Page layout, and the header's scroll margin | 40 | `shell.module.scss` 97, `demo.module.scss` 51 |
  | Changelog | 10 | |

  Stories and tests don't count toward the cap, but the page needs both: a story for each state above and the Playwright checks for them.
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

Build notes, carried from #34 so they reach the Builder:

- **Story padding.** Scroll tests in `main` lean on the story's 16px padding. On the real page there is none, and the fixed header is there instead, so a test that passes in a story can fail in the app. Check scroll and "into view" against the page's own layout.
- **Strict Mode loads the list twice, in development only.** React's Strict Mode runs the list's load effect twice in development (6 of 20 requests in #34's run). A production build loads it once. Every request counts toward the per-minute limit, so make sure the page doesn't load it a third time, and that a test doesn't count the doubled requests in development as a bug.
- **The fixed header, in the real `AppShell`.** The keyboard criterion (a question is never hidden behind the header) has to be proven inside the real `AppShell`, not a story's frame. Check it forwards and backwards, at 375, 768 and 1280.
- **No model call, proven at the server boundary.** The "never calls a model" test asserts at the route or provider boundary, not only in the client: stub the model provider, pick a demo question through the real `ask` route in demo mode, and fail the test if the stub is called at all.

## Open questions

None.
