# SPEC: S4b-2b limits and failures

Status: shipped 2026-12-19, PR #51

## Goal

Someone who reaches the daily limit knows when they can ask again, in their own time. Someone whose question failed knows whether it used one of the day's 25 and what to do next.

Core task: You can't ask any more questions today. Find out when you can ask the next one.
Button version: every message here is fixed text picked by the kind of reply. Model needed for: nothing, build the button

## User and core tension

A support lead in the middle of a conversation with a customer, with 25 questions a day. They want to try again at once, but a try may cost a question. The page says what is known and says "may" where it isn't.

Promises:

- it never tells me an attempt was free when it may have counted
  Check: `npm test` | against: fake
- there is always a way to get my question to a person
  Check: `npm run test:storybook` | against: fake

## Acceptance criteria

Daily limit (layout: opt-3 of the sketch)

- [ ] When a question comes back as over the daily limit, no failure card shows. Above the button it says: "You've asked today's 25 questions. You can ask again at 7:00 PM your time (midnight UTC). Your question stays here until then." The time is midnight UTC in the reader's own time zone.
- [ ] When that time falls on the reader's next day, the message says "You can ask again tomorrow at 7:00 PM your time (midnight UTC)." Once that day has begun on a page left open, "tomorrow" goes. The message isn't announced again for it. The owner ruled the wording on 2026-12-19.
- [ ] It is announced once, after the focus has settled. "Copy for a person" is beside Ask.
- [ ] Ask stays focusable with `aria-disabled`, and the message above is its description.
- [ ] At midnight UTC the message goes and Ask enables itself. The question is still in the box and isn't sent. "You can ask again now." is announced once.
- [ ] When the limit lifts, "Today" in the date field becomes the new UTC day, and "Copy for a person" gives that day too. A date the person picked stays. The owner ruled this on 2026-12-19.
- [ ] When "Ask again" in a failure card comes back over the limit, the focus moves from the card, which goes, to Ask. It is never lost.
- [ ] The core task's expected answer is the time in that message.

Whether it used a question

- [ ] A server error in Canon's own words says: "Something went wrong on Canon's side. This attempt didn't use up a question."
- [ ] Any other reply with status 500 or above, such as a host's timeout, says: "Something went wrong on Canon's side. This attempt may still count as a question." Both keep "Ask again". The owner ruled this on 2026-12-19.
- [ ] A lost connection says: "The connection to Canon was lost. If Canon had already answered, it may still count."
- [ ] Any other reply that isn't Canon's, too many requests aside, says: "Canon got a reply it didn't understand. This attempt may still count as a question."
- [ ] Too many requests says nothing about the count and keeps its countdown.

Unknown error

- [ ] The actions are "Reload page", then "Copy for a person". There is no "Ask again".
- [ ] "Reload page" reloads the page, and the question and its date are back in their fields, not sent.

A date that can't be read

- [ ] When the date field holds text that can't be read as a date, and the sign-in panel or "Reload page" takes over, Canon uses the date the question was last sent with. The panel shows it, "Copy for a person" copies it, and it is in the date field afterwards. If the question was sent with no date, it stays today. The owner ruled this on 2026-12-19.
- [ ] A date field the person emptied on purpose still means today.

Everywhere

- [ ] What "Copy for a person" copies names the reason, with the same sentence the page shows.
- [ ] Leaving midway in any other way still discards what is typed, silently and on purpose, until S4b-3.
- [ ] The read-only demo says nothing about a question being used.
- [ ] Everything works by keyboard alone, and there is no sideways scroll at 375px.
- [ ] Styles use Canon theme tokens and Carbon components only.

## States to cover

- default
- hover
- focus
- disabled
- empty | does not apply: a failure needs a question first
- least room
- selected | does not apply: nothing on this page is selected
- shortest content
- daily limit reached
- daily limit until tomorrow
- daily limit over
- server error
- server error that isn't Canon's
- network error
- unknown error
- reloaded after unknown error
- session ended after an unreadable date
- longest string
- missing optional fields

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`). Covered by "longest string"
- Missing optional fields: a reply with no state or no message is an unknown error
- No list is shown. The server sends no number of questions used, only that the limit of 25 was reached
- Time zones: New York (7:00 PM), Kolkata (5:30 AM) and UTC (12:00 AM), in unit tests, with the limit reached on the same local day and on the day before
- Fixture source: the gate's own replies in `auth/gate.ts` (429 limit_reached) and the replies in `stories/ask/LivePage.stories.tsx`

## Motion to cover

none, no motion

## Visual baseline

The "Ask/Live page" and "Ask/Failed request" stories on `main`. They change only in the states named above.

Sketch: docs/sketches/limits-and-failures/

## Out of scope and protected paths

Out of scope:

- Signing in and not on the list (`docs/specs/s4b-2b-signing-in.md`), which is built first. This one uses its kept question for "Reload page", and changes only what its panel does with a date that can't be read
- A running count of questions left, which the server doesn't send
- The daily budget handoff, which the answer card already shows
- A cap on failed attempts per person (before hosting)
- New npm packages

Protected paths. No file under these changes:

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

G9: about 155 source lines (110 x 1.4). Stop and ask past 350.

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

## Open questions

none
