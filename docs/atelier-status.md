# Atelier status

## Next

S4b-2b, PR 3 of 3: limits and failures, from `docs/specs/s4b-2b-limits-and-failures.md`, which the owner has approved. The Builder moves once signing in is merged.

## Owed

- The demo list's disabled questions use the real disabled attribute, against the host file's ruling. Carbon's list item passes nothing else, so it needs its own ticket. Owner: Builder, this lane.
- The comment on the `asked` prop in `components/ask/SignInPanel.tsx` is out of date: the prop can now hold an edit that was never asked. Owner: the limits and failures build, this lane.
- An unreadable date typed after a failure comes back as today once signed in, with nothing saying so, and no test covers it. Owner: the limits and failures build, this lane.
- An email sign-in link opens a new tab, where the question box is empty, and nothing says the question waits in the first tab. It is due before Canon sends real emails. Owner: Phase 4, this lane.
- In development every page shows two errors, a script tag in `app/layout.tsx` and a header theme menu that doesn't match between server and browser. They need their own small fix. Owner: Builder, this lane.

## Decisions

2026-12-07 Align-2: Carbon's pairings 4, 5, 6, 7 (one line) and 8 stay as Carbon draws them. One override: "Still working" on the live page sits beside line one when its label wraps.
2026-12-07 Align-2: one Builder pass past the 3-pass limit, scoped to the pass-3 findings, as an owner exception.
2026-12-07 Atelier's spec gate stays as it is: a SPEC with no Core task line is still valid (R5 finding 27, an idea for later).
2026-12-19 S4b-2b: when someone has to sign in, a panel takes the place of the question box. The daily limit's message sits at the box.
2026-12-19 S4b-2b: the newest words in the box survive signing in. The sent question is kept only when the box is empty.
2026-12-19 S4b-2b: "Use another account" clears the question, and the panel says so first.
2026-12-19 S4b-2b: a very long question shows whole on a phone, even when "Sign in" ends up below the first screen.
2026-12-19 S4b-2b: a question left behind by someone who walks away from "Sign in" may show to the next person who signs in in that tab.

## Splits

none
