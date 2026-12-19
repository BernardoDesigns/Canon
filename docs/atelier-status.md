# Atelier status

## Next

S4b-2b is done, in pull requests 49, 50 and 51. First ticket: the fast clock at midnight UTC, listed under Owed. It needs a short SPEC, and the owner's OK before any protected server file changes.

After it, S4b-3, leaving and returning, from `docs/specs/s4b-3-leaving.md`. That SPEC is older than S4b-2b and has to be updated first: the question is already kept through signing in, and "Reload page" keeps it too.

## Owed

- The demo list's disabled questions use the real disabled attribute, against the host file's ruling. Carbon's list item passes nothing else, so it needs its own ticket. Owner: Builder, this lane.
- An email sign-in link opens a new tab, where the question box is empty, and nothing says the question waits in the first tab. It is due before Canon sends real emails. Owner: Phase 4, this lane.
- In development every page shows two errors, a script tag in `app/layout.tsx` and a header theme menu that doesn't match between server and browser. They need their own small fix. Owner: Builder, this lane.
- A device clock that runs fast can block Ask for almost a day when the daily limit is reached just before midnight UTC. The fix is a reset time in the server's reply, which is protected code, so it needs the owner's OK. First ticket. Owner: Bernardo, this lane.
- "Reload page" loses the question when the browser blocks storage, and nothing says so. Owner: Builder, this lane.
- When "Ask again" comes back over the daily limit, a screen reader may say the message twice. It needs a check by ear. Owner: Bernardo, this lane.
- "Copy for a person" takes the keyboard focus with it when a question over 1,000 characters is cut back under the limit. Owner: Builder, this lane.

## Decisions

2026-12-07 Align-2: Carbon's pairings 4, 5, 6, 7 (one line) and 8 stay as Carbon draws them. One override: "Still working" on the live page sits beside line one when its label wraps.
2026-12-07 Align-2: one Builder pass past the 3-pass limit, scoped to the pass-3 findings, as an owner exception.
2026-12-07 Atelier's spec gate stays as it is: a SPEC with no Core task line is still valid (R5 finding 27, an idea for later).
2026-12-19 S4b-2b: when someone has to sign in, a panel takes the place of the question box. The daily limit's message sits at the box.
2026-12-19 S4b-2b: the newest words in the box survive signing in. The sent question is kept only when the box is empty.
2026-12-19 S4b-2b: "Use another account" clears the question, and the panel says so first.
2026-12-19 S4b-2b: a very long question shows whole on a phone, even when "Sign in" ends up below the first screen.
2026-12-19 S4b-2b: a question left behind by someone who walks away from "Sign in" may show to the next person who signs in in that tab.
2026-12-19 S4b-2b: a typed date that can't be read gives way to the date the question was last sent with.
2026-12-19 S4b-2b: only a server error in Canon's own words says an attempt was free. Any other says it may still count. Both keep "Ask again".
2026-12-19 S4b-2b: when the daily limit lifts, "Today" becomes the new day. The limit's message says "tomorrow" when that is the reader's next day.

## Splits

none
