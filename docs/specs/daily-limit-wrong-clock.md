# SPEC: Daily limit on a wrong clock

Status: shipped 2026-12-20, PR #53

## Goal

Someone who reaches the daily limit can ask again when the day really turns at midnight UTC, even if their device's clock is wrong.

Core task: You've run out of questions for today. Find out when you can ask the next one.
Form after an edit: none, the question box stays and nothing replaces it
Focus when gone: Copy for a person goes when the limit lifts, focus lands on Ask

## User and core tension

A support lead in the middle of a conversation with a customer. They need a time they can trust, on a device whose clock they never think about.

Promises:

- a clock that is wrong, and stays wrong, never keeps me blocked after the limit has lifted
  Check: `npm run test:storybook -- tests/storybook/limits-and-failures.spec.ts` | against: fake
  Kept when: "You can ask again now."

## Acceptance criteria

- [ ] The "limit reached" reply carries the seconds left until midnight UTC, rounded up. At 23:57:00 it sends 180. It is never 0 and never more than a day.
- [ ] With a clock 5 minutes fast and the limit reached at 23:57 UTC, Ask enables itself 3 minutes later, not a day later.
- [ ] With a clock 5 minutes slow, Ask doesn't enable itself before the server's midnight.
- [ ] In both cases the message gives the true reset time in the reader's time zone (7:00 PM in New York), not 7:05 or 6:55. That is the core task's expected answer.
- [ ] When the limit lifts, "Today" is the new UTC day, also on a slow clock.
- [ ] If the reply has no usable wait, the page uses the device's clock, as it does now.
- [ ] When the limit lifts | announced: "You can ask again now.", once | focus: stays where it is, or lands on Ask if it was on Copy for a person.
- [ ] The question stays in the box and isn't sent.
- [ ] If the device's clock is corrected while the page is open and the computer is awake, Ask still enables itself by the server's midnight. If the correction moves the clock forward, Ask may enable early. Asking then uses no question and shows the limit again.
- [ ] The right day in "Today" and the message is promised for clocks less than 12 hours wrong.
- [ ] If the clock is corrected during the wait and the computer also sleeps, before or after the correction, Ask can stay blocked past midnight UTC for as long as the clock was fast. Reloading the page clears it.
- [ ] After a correction, "Today" and the message's "tomorrow" can be a day off for up to as long as the clock was wrong. Reloading the page clears it.

## States to cover

Nothing visible: the daily limit looks the same, only when it lifts changes.

- default
- empty | does not apply: the limit needs a sent question first
- least room
- selected | does not apply: nothing here is selected
- shortest content
- longest string
- daily limit on a fast clock
- daily limit on a slow clock
- daily limit over on a fast clock
- daily limit with no wait sent

## Data to cover

- Longest realistic string: the question, 1,000 characters, the server's cap (`MAX_QUESTION_CHARS` in `lib/kb/validate.ts`)
- The wait can be missing from the reply. Covered by "daily limit with no wait sent"
- No list is shown
- Fixture source: the gate's own reply in `auth/gate.ts` (429 limit_reached)

## Motion to cover

none, no motion

## Visual baseline

The daily limit stories in "Ask/Live page" on `main`. Nothing should look different.

Sketch: none, the layout does not change

## Out of scope and protected paths

Out of scope:

- The message's wording
- A count of questions left
- The per-minute limit
- Every protected file not named below

Two protected files change. The owner approved both by name on 2026-12-20 (UTC), and pastes the lines in by hand, so the lock stays on:

- `auth/gate.ts`: the "limit reached" reply also sends the seconds left until midnight UTC, in a `Retry-After` header. Sign-in, the limit of 25 and the counting don't change
- `lib/kb/types.ts`: one comment that would no longer be true

`lib/kb/client.ts` already passes that header to the page, so it doesn't change.

Protected paths:

- `auth/`, except `auth/gate.ts` as above
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
- `lib/kb/`, except the comment in `lib/kb/types.ts` as above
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

G9: about 42 source lines (30 x 1.4). Stop and ask past 350.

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
