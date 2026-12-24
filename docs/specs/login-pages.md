# SPEC: Canon's login pages

Gaps: 8, 8 answered
- Gap 1: How does the locked file change? | answer: "Yes to both", to the full list with this pick: One entry in auth/config.ts, in its own small pull request, last | Bernardo, 2026-12-24 05:38
- Gap 2: Which real answer stands beside the form? | answer: "Yes to both", to the full list with this pick: "Tracking says my package was delivered but it isn't here. What now?" | Bernardo, 2026-12-24 05:38
- Gap 3: The full answer card, or the sketch's simpler block? | answer: "Yes to both", to the full list with this pick: the simpler block, with no links | Bernardo, 2026-12-24 05:38
- Gap 4: Does the answer carry the AI label? | answer: "Yes to both", to the full list with this pick: yes, the same one as in the app | Bernardo, 2026-12-24 05:38
- Gap 5: Which dates show? | answer: "Yes to both", to the full list with this pick: "As of December 23, 2026" and the policy's "last updated" date | Bernardo, 2026-12-24 05:38
- Gap 6: Does signing out get Canon's look too? | answer: "Yes to both", to the full list with this pick: yes, one page with one "Sign out" button | Bernardo, 2026-12-24 05:38
- Gap 7: After an expired link, does the person still land where they were heading? | answer: "Yes to both", to the full list with this pick: yes, if the browser remembers, otherwise Canon's first page | Bernardo, 2026-12-24 05:38
- Gap 8: What does someone signed in but taken off the list see? | answer: "Yes to both", to the full list with this pick: "This account isn't on the list" | Bernardo, 2026-12-24 05:38

Times are UTC. "Yes to both" answered two questions: are the picks for the 8 gaps and the page checklist okay, and can one entry be added to the locked `auth/config.ts`.

## Goal

People on Canon's list sign in on pages that look like Canon and show one real answer beside the form, in place of Auth.js's plain default pages.

Core task: Get into Canon with your email address and end up back where you started.
Core task done when: "Check your email" or "Your question"
Form after an edit: "Use a different email" brings the form back with the address that was sent, ready to edit
Focus when gone: the form goes when the link is sent, focus lands on the title "Check your email"; "Use a different email" goes when the form is back, focus lands on the Email field
Button version: signing in is a form and a link, and the answer beside it is a saved one. Model needed for: nothing, build the button

## User and core tension

User: someone the owner put on Canon's list, such as a hiring manager looking at the portfolio, opening Canon for the first time
Arrives from: any page of Canon that needs an account, signed out

They want in quickly, and the page also wants to show what Canon does. Where the two pull apart the form wins: it comes first on a phone and in the reading order.

Promises:

- a question I typed is still there after I sign in again in the same tab
  Check: `npx playwright test tests/storybook/signing-in.spec.ts` | against: fake
  Kept when: "Your question"

## Acceptance criteria

The frame, the same on every page here

- [ ] The header has "Canon" and the theme switch. It has no company menu and no left nav.
- [ ] At Carbon lg (1056px) and wider, the form is on the left half and the answer on the right half. Below that they are one column, the form first.
- [ ] The answer is a recorded one from `demo/responses.json`, shown word for word with its question, its quote, and the quote's document and "last updated" date: "Tracking says my package was delivered but it isn't here. What now?" Under the question it says "Halden Goods, a made-up company", then "As of December 23, 2026". The answer has the AI label and explanation the answer card uses. Nothing in it is a link, because the pages behind it need a sign-in. A unit test fails when the page's words differ from the recording.
- [ ] At lg and wider the bookshelf stands behind the answer, at the bottom right of the right half, in the divider color. No book is behind the question or the answer's sentence. Below lg there is no shelf.
- [ ] The shelf is hidden from screen readers and can't be pressed. The page makes no call to `/api/<company>/`: the books' line counts are saved in the page, one book for each Halden policy.
- [ ] The page reads in this order: form, then answer. It works by keyboard alone and has no sideways scroll at 320px.
- [ ] Every color, size and space is a Canon token or a Carbon component's own.

Sign in, at `/sign-in`

- [ ] The title is "Sign in to Canon", then "Canon is open to people on its list.", an "Email" field, "Email me a link", "or", and "Continue with GitHub".
- [ ] "Sign in" on the Ask, Wiki and clause pages opens this page, and signing in returns to the page it was pressed on.
- [ ] The email way shows only where Canon can send email: not in a production build, until Phase 4. The GitHub way shows only when `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` are set. "or" shows only between two ways. With neither, the page says "Signing in isn't set up on this copy of Canon."
- [ ] "Email me a link" with an empty field says "Enter your email address", and with a malformed address "Enter an address like name@company.com". The message is on the field, and what was typed stays. announced: the message; focus: the Email field.
- [ ] While the link is being sent the button says "Sending" and a second press does nothing.
- [ ] When sending fails the page says "The link wasn't sent", then "Try again in a minute." The address stays in the field. announced: both lines; focus: stays on the button.
- [ ] Someone signed in and on the list goes straight to the page they were heading for. On the read-only demo everyone does.

Check your email

- [ ] The form's place says "Check your email", then "We sent a link to <address>. It works once, for the next 10 minutes." The minutes come from `EMAIL_LINK_MAX_AGE_S`. announced: the title, then the line; focus: the title.
- [ ] The address is never in the page's URL.
- [ ] "Use a different email" brings the form back. announced: nothing extra; focus: the Email field.
- [ ] Leaving this page midway discards nothing but the message: the link that was sent still works.

Not on the list

- [ ] An email or a GitHub account that isn't on the list gets "This account isn't on the list", then "Sign in with an account that is, or ask the person who invited you to add this one." It names no email and no company. announced: the title, then the line; focus: the title.
- [ ] Its one action, "Use another account", opens the sign-in form with an empty field, and still returns to the page they were heading for.
- [ ] Someone signed in with an account that has been taken off the list sees this page at `/sign-in` too. "Use another account" signs them out first.

Signing out, at `/sign-out`

- [ ] "Use another account" on the Ask, Wiki and clause pages opens "Sign out of Canon?", then "You can sign in with another account next.", with one button, "Sign out". It then opens the sign-in form, and signing in returns to the page it was pressed on.

A link that doesn't work, and any other failure

- [ ] A used or expired link gets "This link doesn't work any more", then "Links work once, for 10 minutes." Its action is "Get a new link", which opens the form. The next link still returns to the page they were heading for, or to Canon's first page when the browser no longer knows it.
- [ ] Any other failure gets "Signing in didn't work", then "Try again. If it keeps happening, tell the person who invited you." Its action is "Try again". It never shows Auth.js's name for the error.

## States to cover

- default
- hover
- focus
- empty
- least room
- selected | does not apply: nothing on these pages is selected
- shortest content
- email only
- GitHub only
- no way to sign in
- bad email
- sending
- sending failed
- check your email
- longest string
- not on the list
- link no longer works
- other failure
- sign out
- wide window

## Data to cover

- Longest realistic string: an email address of 64 characters, on "Check your email" at 320px. Covered by "longest string"
- Optional fields: does not apply, every field on the page is required
- No list is shown: the page has one fixed answer. "empty" is the form with nothing typed
- Fixture source: `demo/responses.json`, a recorded live answer, read-only

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/login/pick.png, pick-sent.png, pick-not-on-the-list.png and pick-phone.png. The answer's words differ from the stills, because the stills shortened a real answer. The answer is a new, simpler block than the answer card, as the stills draw it.

Sketch: docs/sketches/login/

## Out of scope and protected paths

Out of scope:

- Sending real email (Resend), Phase 4
- Asking to be added to the list, sign-up, company names
- A "signed in as" name or a sign-out button in the header
- What the list decides, session length and the daily limits
- New npm packages

The pages and the entry that points at them are separate pull requests. The pages come first, in two parts to stay under the size line (the frame with signing out, then the form), and change nothing under the paths below. The last, small one adds one entry to `auth/config.ts` that sends people to them, on the owner's OK. It comes last, because before the pages exist it would break signing in.

Protected paths:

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

G9: about 330 source lines, a guess. Stop and ask past 350.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also:

- Mock mode only, no model calls
- By hand, in the running app: sign in by email from the Ask page with a question kept, using the link printed in the server log. It needs `AUTH_SECRET` and `AUTH_ALLOWLIST`. GitHub needs its two keys, so it isn't checked without them

## Open questions

none

Kept as it is today, and told to the owner on 2026-12-24: the form tells anyone whether an address is on the list.
