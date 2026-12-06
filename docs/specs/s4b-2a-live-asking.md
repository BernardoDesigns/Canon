# SPEC: S4b-2a live asking

## Goal

A signed-in support lead can type a question on the Ask page and get a cited answer they trust, with a clear wait, a clear arrival and a way to try again when something goes wrong.

Core task: Find out how many days customers had to return something under the policy in force on January 10, 2026, with the wording you'd quote to them.
Core task done when: "Quoted from source" and "Answering as of January 10, 2026" are both in the result.

## User and core tension

Support lead: in the middle of a conversation with a customer. Takeaway: "I got the policy's own words with the date they apply to. When it failed, I knew whether trying again would help."

Demo visitor: sees that a recorded answer looks and reads exactly like a live one, dates included, so they trust the demo shows the real product.

Core tension: they want speed, but a confident wrong answer costs more than a slow right one. If the two pull apart, evidence wins. A wait of up to two minutes, with "Still working", is the price of evidence, and the page never hides the wait or fakes progress to seem faster.

## Acceptance criteria

Asking

- [ ] Outside demo mode, someone signed in sees a question box, a date field and Ask.
- [ ] Ask is disabled while the box is empty or only spaces, and while a question is waiting.
- [ ] A disabled Ask stays focusable: it uses `aria-disabled`, not `disabled`, the way `components/ask/RetryButton.tsx` does, and pressing it does nothing. If Ask had the focus when it was pressed, it keeps the focus through the wait and the countdown, so a keyboard user's next Tab doesn't start from the top of the page.
- [ ] Pressing Ask shows the waiting state within 100ms, and one press sends one request. A double click, or Enter held down, sends one request. A test covers both.
- [ ] A date is sent only when someone picks one. Nothing reads a date out of the question. With none picked, the field reads "Today, <date> (UTC)", the server's UTC day.
- [ ] A character count shows from 900. Past 1,000, Ask is disabled, the message says how many characters to cut and offers "Copy for a human", and the box keeps its text. If Ask is pressed while over the limit, the focus goes back to the box.
- [ ] The count is announced once, politely, when it appears at 900. The over-limit message is announced once when the question goes past 1,000 and once when it comes back under. The count itself is not a live region, so it isn't read on every keystroke.
- [ ] The count appears on the 900th character without moving the box or Ask.
- [ ] The count is the box's raw value counted the way `lib/kb/validate.ts` counts it (UTF-16 code units, before trimming, no normalizing). A test puts an emoji-heavy question at exactly 1,000 and 1,001 characters through both the page's count and `parseAskInput`, and they agree.
- [ ] The answer shows as the S4a card. The question stays in the box, selected, so the next one can be typed over it. Going back to the box by keyboard keeps the selection. A click places the caret as usual.
- [ ] After an answer or a handoff, Ask stays disabled until the question or the date changes, since asking the same thing gets the same result. After a server error or a lost connection, Ask is enabled, the same as "Ask again".
- [ ] When Ask is disabled after an answer or a handoff, a short hint tied to it with `aria-describedby` says "Change the question or date to ask again." If the hint doesn't fit at 375 without moving the box or Ask, it is left out and the PR says so.

Dates

- [ ] Every answer has a date line: "Today, <date> (UTC)" for today, "Answering as of <date>" for any other day, the demo's recorded answers included. When a recorded answer's as-of date is its recording day, the note under it says "This answer was recorded that day." ("…recorded today." on that day) so the date shows once.
- [ ] A recorded answer and a live answer with the same content render the same card. The only difference is the demo's "This answer was recorded…" note.

Waiting

- [ ] While waiting, the box is read-only and shows the question. There is no cancel button and no progress bar.
- [ ] Pressing Ask is announced once, politely, as "Asking…". If Carbon's loading indicator already announces a status, that is the one announcement, not both.
- [ ] After 10 seconds it says: "Still working. An answer can take about two minutes. Your question is already counted, so asking again won't speed it up." It is announced once.

Arrival

- [ ] An arriving answer is announced as "Answer to: <question>" once. When the focus moves to the result, the result's accessible name is "Answer to: <question>" and nothing else is announced. When the reader has moved on, "Answer to: <question>" goes into the polite live region instead. A question over 80 characters is cut at the last word break before 80 and ends in "…". A question with no word break before 80 is cut at 80.
- [ ] The focus moves to the result, with its start below the header and no jump, unless the reader has moved on. Moving on means the focus went somewhere else, or the reader scrolled (wheel, touch, keys or the scrollbar) more than 40px since pressing Ask. A scroll the page makes itself, such as a height change from "Still working", doesn't count. The Builder reports whether 40px felt right in the demo story. Having nothing focused counts as staying, the same rule as the demo page.
- [ ] When a failure arrives and the focus moves, the failure's alert is heard in full: the focus moves first, and the alert goes into the live region after the focus settles. Checked by hand with VoiceOver.

When it doesn't work

- [ ] Server error and lost connection: "Copy for a human" and "Ask again". Too many requests: "Copy for a human", and "Ask again" disabled through the countdown. A handoff (no clause, failed check, daily budget): the card's "Copy for a human", and no "Ask again". Nothing only says "try again".
- [ ] The countdown starts when the too-many-requests reply arrives. Ask is disabled during it too, so it can't get around the wait. The seconds aren't announced as they tick. When the countdown ends, "You can ask again now." is announced once, politely.
- [ ] "Ask again" resends the same question and date. The page never saves a failure and never resends on its own.
- [ ] Until S4b-2b, signed out, not on the list, the daily limit and an unknown error show Canon's own sentence and "Copy for a human", as they do today.

Companies

- [ ] An answer that arrives after someone switches company never shows under the other company. A test switches while a question is waiting.

Leaving midway

- [ ] Until S4b-3, changing page or company, signing in or reloading discards what is typed, waiting or on screen, silently and on purpose. A waiting question may still use one of the day's 25.

Everywhere

- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only. No raw colors or sizes.
- [ ] Carbon's own icon and label pairs (`InlineLoading`, and the `InlineNotification` in `FailedRequest`) stay as Carbon draws them. Align-2 measures them after 2a. Any icon and label pair or pill that Canon itself adds in 2a opts into the shared mixins in `components/answer/_alignment.scss` and is added to the check in `tests/storybook/icon-label-alignment.spec.ts`, passing in Chromium and WebKit. Firefox is measured before any new value is settled (F45), and each engine's number is written beside it. If 2a adds no such pair, the PR says so.
- [ ] Data comes only through the `KbClient` provider. Components import nothing that runs from `engine/`, `auth/` or `lib/kb/server`.

## States to cover

- idle
- question typed
- near the length limit
- too long
- date picked
- pending
- still working
- answered today
- answered past date
- low confidence
- answered question edited
- answered date changed
- handed off
- failed
- network error
- too many requests
- too many requests wait over
- signed out
- arrived after scroll
- recorded same day
- recorded on another day
- company switched while pending
- longest string
- handoff with no reason
- one citation
- four citations
- hover
- focus
- disabled

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`). It is typed, so the story generates it. The longest recorded question is 78 ("What does the Remote Work Policy say about working from a different time zone?"). The longest answer is 596 characters (Brightwater, "Can I work from Portugal for a few weeks?"), the longest handoff reason 434, the longest quote 188.
- Typed: a pasted question with line breaks, emoji (a joined family emoji among them) and accented letters, both composed and decomposed. The "near the length limit" and "too long" stories use it.
- Missing optional fields: `answer` is null on every handoff (4 at Halden, 5 at Brightwater) and the card shows the handoff. An empty `escalate_reason` shows "No reason was given. A person needs to look at this one." A `confidence` of high shows no tag.
- Counts: citations 0, 1 and many, where many means 4, the most in the data (Halden). Count 0 is always a handoff, enforced by the grounding check (`checkGrounding` and `finalize` in `engine/respond.ts`), so "handed off" covers it and there is no separate empty state. Conflicts 0 or 1. Several conflicts belong to S4b-1d.
- Fixture source: the recorded eval answers in `lib/kb/fixtures/halden-goods.ts` and `brightwater-labs.ts`, read-only, standing for production (owner, 2026-12-04). The real-app check gets its answers from `engine/models/mock.ts`.

## Motion to cover

- pending | state: pending | starts: click on Ask
- still-working | state: still working | starts: click on Ask
- countdown | state: too many requests | starts: click on Ask
- arrival | state: answered today | starts: click on Ask
- char-count | state: near the length limit | starts: page load | primary: the Ask button

## Visual baseline

none, first build

For what 2a changes on existing screens, the S4a card on `main` and the "Ask/Demo page" stories from #36 are the baseline. They may change only in the card's date line and the demo's note under the card.

Component reference only: the Carbon web kit, https://www.figma.com/design/BntIRANvX2c2Ii5lPvEhj0/IBM%C2%AE-Carbon-Design-System---Canon?node-id=58-2763

## Out of scope and protected paths

Out of scope:

- S4b-2b: the sign-in panel, "Sign in to ask" and "Use another account", "not on the list" with its actions, the daily limit's reset time, an unknown error's next step, and the sentences that say whether a failure used a question
- S4b-1d: which conflict each "Conflicting" quote belongs to, and the several-conflicts story
- Changes to the card, the shared messages, the demo list and the demo page, except: the card's date line, the demo's note under the card, moving the focus-on-arrival logic out of `DemoAsk` into something both pages share, and the arrival announcement
- Keeping questions and answers when someone leaves, and the company-switch notices (S4b-3)
- Canon's own sign-in and "not on the list" pages (their own ticket, before 1.0)
- Everything under "Follow-ups for the next locked PR" in `docs/PLAN.md`, including the demo markers, the "why" line and the "suggested questions" wording
- Unicode normalizing for the character count (a locked-path call in `lib/kb/validate.ts`)
- The `overridden` AI state: reviewer overrides arrive in S6; nothing on this page can show one yet
- Follow-up questions, conversation history, streaming, and a cancel button
- Links from quotes to clause pages (S1), and approving or editing clauses (S6)
- Keeping questions across browser tabs, devices or a reload
- A cap on failed attempts per person (before hosting)
- New npm packages, the parked Storybook 11 upgrade, and the 2026-12-03 research backlog

Protected paths. No file under these changes. The page may import types from `lib/kb/types`, and may read `demoMode()` and the session on the server. Stories may read `lib/kb/fixtures`. Checked on 2026-12-04: 2a needs no edit under any of them. The page already works out the server's UTC day in `app/[tenant]/ask/page.tsx`, and a live question in mock mode reaches `engine/models/mock.ts` through the existing ask route.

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
- G4 Tests. Every state gets a Playwright check on the built Storybook, run by `npm run test:storybook` from a throwaway server the test starts and stops itself. Plain logic gets unit tests: the trim at 80 characters, the count matching `validate.ts`, and the date line. Asking and getting an answer is the happy path, and a server error is the error path.
- G5 Accessibility
- G6 Visual. Every state in both themes, at 375, 768 and 1280.
- G7 Lane. The protected list is the longer one above.
- G8 Readability
- G9 PR hygiene. About 300 source lines, cap 400. If over, stop and ask for a split or a stated exception (F33). Stated exception (owner, 2026-12-05): one PR at about 420 to 430 source lines, the demo naming included, with no reformatting to fit. Pass 2 came to 413. The fix for the date field's silent clear landed in pass 3, at 430. Hard ceiling 440: past that, stop and ask. The PR says why it's over. Exception: no feature flag. Canon isn't hosted, so only signed-in, allowlisted people on a local server reach live asking, and S4b-2b follows it. Before hosting, 2b has shipped or live asking is behind a flag (`docs/PLAN.md`, Phase 4).
- G10 Taste
- G11 Motion. There is no `atelier.motion.json` and 2a authors no new motion (the spinner is Carbon's, the countdown is a text change), so the frame strips and the reduced-motion and layout-shift checks are what count. The arrival strip is checked for layout shift even though its scroll is instant. Exception: the render harness can't film Storybook targets yet, so no frame strip can be made. The render plan still has a motion entry for each of the five transitions on the state named under Motion to cover. Until the harness can film Storybook, Playwright checks the layout promises directly by comparing bounding boxes before and after: Ask doesn't move when the count appears at 900, and nothing above the answer moves when it arrives. Keep these checks small. The PR lists the five frame strips as owed under "Not checked".

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- All seven checks pass on the final commit and are recorded through `run-tests.sh`: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build` and `npm run test:storybook`
- Recorded eval runs, `.claude/lane-rules.json` and `package.json` are identical to `main`
- `CHANGELOG.md` is updated under `[Unreleased]`
- The walk: a new story of the full Ask page in mock mode, inside the real `AppShell`, on `localhost:6006`. The owner confirms Storybook is running and the story count looks right before the walk
- By hand with VoiceOver: a failure's alert is heard in full when the focus moves. NVDA is not checked (no Windows machine): the PR lists it under "Not checked", and it is on the plan's pre-1.0 review list
- The owner sets up local sign-in (Auth.js secrets and an allowlisted account in `.env.local`). Then, in the real app in mock mode, before merging and at no cost, the owner asks a question, gets an answer and sees the "Today" date line

Build notes:

1. The walk story's mock client picks its answer by date, not by question: sent January 10, 2026, it returns Halden's January 10 recording (30 days); any other date, or none, returns the November 22 one (14 days). The walker can word the question any way it likes, and a wrong date shows the wrong policy. The code says so.
2. The done-when check reads the result, not the whole page.
3. The done-when line pins the past-date wording "Answering as of". If it ever changes, the Core task done-when line changes with it.
4. The focus-on-arrival logic moves out of `DemoAsk.tsx` into something both pages share. The demo page's stories and tests must pass unchanged, apart from the date line, the note under the card and the result's name. The demo's result is named "Answer to: <question>" like the live page's, so a recorded answer is announced the same way as a live one, and the demo tests' locator changes with it.

Assumptions to seed in `.atelier/assumptions.md`:

- S1. A walker that types the literal words "Answering as of January 10, 2026" into the box would see them echoed there. The done-when check reads only the result, and the risk is accepted.
- S2. A decomposed "é" counts as 2, the way the server counts it, which can surprise people. Normalizing both sides is a later call, on a locked path.
- S3. A page left open across midnight UTC still says yesterday in the date field, while the server answers as of the new day. The card then shows "Answering as of <the new day>". It is honest, not wrong, and isn't fixed in 2a.

## Open questions

None.
