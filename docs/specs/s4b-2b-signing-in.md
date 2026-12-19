# SPEC: S4b-2b signing in

Status: shipped 2026-12-19, PR #50

## Goal

Someone who is signed out, or whose session ends while they ask, can sign in from the Ask page and carry on with the same question. Someone whose account isn't on the list learns that, and can still get the question to a person.

Core task: Find out how many days customers have to return something. You may be asked to sign in on the way.
Core task done when: "Quoted from source"
Button version: signing in and keeping a question are plain controls and browser storage. Model needed for: nothing, build the button

## User and core tension

A support lead in the middle of a conversation with a customer. They want to carry on at once, but Canon has to know who is asking. Where the two pull apart, signing in wins and the question waits for them.

Promises:

- a question I typed is still there after I sign in again in the same tab
  Check: `npm run test:storybook` | against: fake
- a question kept for one company never shows under another
  Check: `npm test` | against: fake
- nothing is asked for me after I sign in
  Check: `npm run test:storybook` | against: fake

## Acceptance criteria

Signed out when the page opens (layout: opt-1 of the sketch)

- [ ] Nobody sees the question box, the date or Ask before they sign in. The page opens with a panel in their place, and the box never flashes up first.
- [ ] The panel says: "Sign in to ask", then "Live answers are for people on Canon's list. You'll come back to this page." Its one action is "Sign in".
- [ ] "Sign in" opens Auth.js's own sign-in page, and signing in returns to the same company's Ask page.

Session ended while asking

- [ ] When a question comes back as signed out, the panel takes the place of the box, the date and Ask. No failure card shows.
- [ ] The panel says: "Sign in to get your answer", then "You were signed out, so this wasn't answered. It will be in the box when you come back." The question shows under it, whole, with its date if one was picked.
- [ ] The focus moves to the panel, and the panel's title and text are heard once.
- [ ] The actions are "Sign in", then "Copy for a person".

Not on the list

- [ ] When a question comes back as not allowed, the panel says: "This account isn't on the list", then "Use an account that is, or pass your question to a person." The question shows under it. It names no company.
- [ ] The actions are "Use another account", then "Copy for a person".
- [ ] Next to the actions the panel also says: "Switching accounts clears your question." Someone using a screen reader hears it with "Use another account". The owner ruled this on 2026-12-19.
- [ ] "Use another account" opens Auth.js's own sign-out page, then returns to the same company's Ask page, with the "Sign in to ask" panel.

Keeping the question

- [ ] Pressing "Sign in" with a question in the panel keeps the question and its date in that browser tab only, under its company.
- [ ] If the question or date was changed after it was sent, the panel shows and keeps what is in the box now. If the box is empty, it keeps the question that was sent. The owner ruled this on 2026-12-19.
- [ ] Pressing "Use another account" clears the question and its date, and removes every question Canon kept in that tab. Whoever signs in next finds an empty box. The owner ruled this on 2026-12-19, for privacy on shared computers.
- [ ] Back on the same company's Ask page, both are in their fields, the focus is in the box, and the kept copy is removed from storage.
- [ ] A kept question is never sent until Ask is pressed.
- [ ] A question kept for one company never shows on another company's page.
- [ ] With browser storage blocked, or a kept copy that can't be read, signing in still works and the box is empty. Nothing breaks and no error shows.
- [ ] An email sign-in link that opens a new tab doesn't carry the question. It stays in the first tab.

Page titles

- [ ] The page title styles in `components/ask/demo.module.scss`, `components/ask/live.module.scss`, `components/shell/shell.module.scss` and `app/not-found.tsx` come from one shared type mixin. No screenshot of an existing page changes, except the not found page's letter spacing.

Everywhere

- [ ] Leaving midway in any other way (another page, another company, a reload) still discards what is typed, silently and on purpose, until S4b-3.
- [ ] The read-only demo is unchanged and asks nobody to sign in.
- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only.

## States to cover

- default
- hover
- focus
- empty
- least room
- selected | does not apply: nothing on this page is selected
- shortest content
- signed out
- session ended
- session ended with a date
- session ended after an edit
- not on the list
- question kept through sign-in
- question cleared by another account
- storage blocked
- longest string
- missing optional fields

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`), pasted with line breaks, emoji and accents. Covered by "longest string"
- Missing optional fields: the date is optional, and with none picked it comes back as today
- No list is shown. The page holds one question or none, and none is the "empty" state
- Fixture source: the recorded eval answers in `lib/kb/fixtures/halden-goods.ts`, read-only, and the gate's own replies in `auth/gate.ts` (401 signed_out, 403 not_allowed)

## Motion to cover

none, no motion

## Visual baseline

The "Ask/Live page" stories on `main`. They change only in the two states named above.

Sketch: docs/sketches/signing-in/

## Out of scope and protected paths

Out of scope:

- The daily limit, server errors, lost connections and unknown errors (`docs/specs/s4b-2b-limits-and-failures.md`)
- Canon's own sign-in page. Someone who signs in with an account that isn't on the list meets Auth.js's own "Access Denied" page. Canon's message shows only for someone taken off the list while signed in
- Keeping questions across tabs, devices, other pages or a company switch (S4b-3)
- A "signed in as" name or a sign-out button in the header
- New npm packages

Protected paths. No file under these changes. The page may read the session and `demoMode()` on the server:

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

G9: about 320 source lines (230 x 1.4). Stop and ask past 350.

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
- The walk: a story of the whole Ask page in the real shell, where the session ends on the first Ask and "Sign in" comes back signed in. The owner starts Storybook for it
- By hand, in the real app in mock mode, before merging: the owner signs in by email, types a question, signs out in a second tab, presses Ask, signs in again and finds the question in the box. The sign-in link is printed in the server log and is pasted into the same tab. It needs `AUTH_SECRET` and `AUTH_ALLOWLIST` in `.env.local`, and both are there. Signing in with GitHub isn't checked: `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` aren't set

## Open questions

none

Settled by the owner on 2026-12-19, both leaving the build as it is:

- A very long question shows whole on a phone, even when that puts "Sign in" below the first screen.
- If someone presses "Sign in" and walks away, the next person to sign in in that tab finds the question. It is rare, and closing the tab removes it.
