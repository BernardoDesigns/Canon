# SPEC: S4b-2 live asking

Split on 2026-12-04 (`docs/PLAN.md`, decisions log): S4b-1d (which conflict each quote belongs to), then S4b-2a (live asking, [docs/specs/s4b-2a-live-asking.md](s4b-2a-live-asking.md)), then S4b-2b. S4b-2a carries everything below that it needs, including the criteria owed from #36. What is left here is S4b-2b's starting point: signing in, not on the list, the daily limit, an unknown error and whether a failure used a question. It is interviewed to ten headings before its build.

## Goal

Someone asks a company's knowledge base a question on the Ask page and gets the S4a answer card, or a plain reason why not and what to do next. This ticket covers asking live questions: the box, the date, waiting, every blocked state and signing in. The card and the shared messages are S4b-1a, the demo list and its page are S4b-1b and S4b-1c, and leaving and returning is S4b-3.

## User and core tension

A support lead in the middle of a conversation with a customer. They want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins.

## Acceptance criteria

Asking

- [ ] Outside demo mode, someone signed in sees a question box, a date picker and Ask.
- [ ] Ask is disabled while the box is empty or only spaces, and while a question is waiting.
- [ ] Pressing Ask shows the waiting state within 100ms, and one press sends one request.
- [ ] The date is sent only when someone picks one. With none picked, the field reads as today. "Today" is the UTC date, the same day the server uses.
- [ ] A character count shows from 900. Past 1,000, Ask is disabled, the message says how many to cut and offers "Copy for a human", and the box keeps its text and takes focus.
- [ ] The answer shows as the S4a card. The question stays in the box, selected, so the next one can be typed over it.
- [ ] After an answer, Ask stays disabled until the question or the date changes.

Waiting

- [ ] While waiting, the box is read-only and shows the question. There is no cancel button and no progress bar.
- [ ] After 10 seconds it says: "Still working. An answer can take about two minutes. Your question is already counted, so asking again won't speed it up." It is announced once.

When it doesn't work

- [ ] Each state shows the actions in this table, and nothing only says "try again".

| State | What the person can do |
|---|---|
| Signed out | Sign in, and Copy for a human if a question was sent |
| Not on the list | Copy for a human, and Use another account |
| Question limit reached | Copy for a human, with the reset time in the reader's local time and UTC second |
| Too many requests | Copy for a human, and Ask again once the wait is over |
| Server error, network error | Copy for a human, and Ask again |
| Too long | Shorten it, and Copy for a human |
| Unknown error | Copy for a human |
| No clause, failed check, daily budget | The S4a card's Copy for a human. No Ask again |

- [ ] Ask is disabled during the too-many-requests wait, so it can't get around the countdown.
- [ ] A server error says "This attempt didn't use up a question." A lost connection says "If Canon had already answered, it may still count."
- [ ] "Not on the list" names no company.
- [ ] Ask again resends the same question and date, and the page never saves a failure or resends on its own.

How Ask again meets the 30-second cache and the 25-a-day count. This is the server's behavior today, which the page must not contradict:

| What happened | Uses a question? | What Ask again does |
|---|---|---|
| Server error (unreadable reply, timeout, dropped call to the model) | No | A new attempt. Failures are never cached |
| Too many requests | No | A new attempt, once the wait is over |
| Connection lost, and the server failed too | No | A new attempt |
| Connection lost, but the server answered | Yes | Within 30 seconds of the first ask: the same answer, no new model call, and a second question is used. Later: a new attempt and a second question |
| Connection lost, server still working | Yes, unless it fails | Within 30 seconds of the first ask: joins the same attempt. Later: starts another paid attempt (a logged follow-up) |

A handoff isn't a failure. It uses a question and is kept for 30 seconds.

Signing in

- [ ] Signed out, "Sign in to ask" replaces the box. The button opens Auth.js's own sign-in page, and signing in returns to the same company's Ask page.
- [ ] "Use another account" opens Auth.js's own sign-out page, then returns to the Ask page with the sign-in panel.

Companies

- [ ] An answer that arrives after someone switches company never shows under the other company. A test switches while a question is waiting.

Owed to S4b-2a from the S4b-1c page (#36), for the split to carry

- [ ] An answer for today says so in the "Today, <date> (UTC)" wording, the demo's recorded answers included. Today every recorded answer opens with "Answering as of <the day the page loaded>", which a visitor can read as the answer's own date.
- [ ] When a failure arrives and the focus moves to the result, the failure's alert is still heard in full. The SPEC says which comes first, and it is checked by hand with VoiceOver and NVDA, since Playwright can't hear it.
- [ ] An answer that arrives after the reader has scrolled away leaves the focus and the scroll where they are, the same as when they moved the focus.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

Leaving midway: until S4b-3, changing page or company, signing in or reloading discards what is typed, waiting or on screen. A waiting question may still use one of the day's 25.

## States to cover

- idle
- question typed
- near the length limit
- too long
- date picked
- waiting
- still working
- answered
- answered question edited
- answered date changed
- handed off
- server error
- network error
- too many requests
- too many requests wait over
- question limit reached
- signed out
- signed out after asking
- not on the list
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

- Changes to the card and the shared messages (S4b-1a) or the demo list and its page (S4b-1b and S4b-1c), beyond using them
- Keeping questions and answers when someone leaves, and the company-switch notices (S4b-3)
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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests. Asking and getting an answer is the happy path, and a server error is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 400 source lines. If over, stop and ask for a split or a stated exception (F33). Exception: no feature flag. Outside demo mode the Ask page is an empty placeholder today, and demo mode is unchanged.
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
- The owner asks, gets an answer, sees the signed-out panel and signs in, in the real app in mock mode, before merging, at no cost

## Open questions

None.
