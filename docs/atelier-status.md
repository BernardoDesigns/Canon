# Atelier status

## Next

Bernardo picks what to refine first in the Graph view. Claude suggests showing the pressed rule's own words.

## Owed

- GitHub doesn't require the new checks yet, so a red pull request can still be merged. They are picked under Settings, Rules, after their first run. Owner: Bernardo, this lane.
- The demo list's disabled questions use the real disabled attribute, against the host file's ruling. Carbon's list item passes nothing else, so it needs its own ticket. Owner: Builder, this lane.
- An email sign-in link opens a new tab, where the question box is empty, and nothing says the question waits in the first tab. It is due before Canon sends real emails. Owner: Phase 4, this lane.
- In development every page shows two errors, a script tag in `app/layout.tsx` and a header theme menu that doesn't match between server and browser. They need their own small fix. Owner: Builder, this lane.
- "a clock that is wrong, and stays wrong, never keeps me blocked after the limit has lifted": only checked against a fake clock, so see Ask enable itself on the real page at midnight UTC (7:00 PM in New York). Owner: Bernardo, this lane.
- "Reload page" loses the question when the browser blocks storage, and nothing says so. Owner: Builder, this lane.
- When "Ask again" comes back over the daily limit, a screen reader may say the message twice. It needs a check by ear. Owner: Bernardo, this lane.
- "a typed question is still there when I come back": only checked against a fake, so type one on the real page, open Wiki and come back. Owner: Bernardo, this lane.
- "leaving and returning never asks twice": only checked against a fake, so ask on the real page, open Wiki and come back while it waits. Owner: Bernardo, this lane.
- "one company's question never shows under another": only checked against a fake, so type a question on the real page and switch company. Owner: Bernardo, this lane.
- A person told "This account isn't on the list" who then signs in from another tab with an account that is on it still sees that message on return. Owner: Bernardo, this lane.
- "Checking a quote never loses my answer or my place": only checked against a fake and in the read-only demo, so on the signed-in live page ask, open a quote, press "Back to your answer" and see the same quote with the focus on it. Owner: Bernardo, this lane.
- A clause with three or more versions lists only two on its page, because the clause data sends one other version. It needs a change to the locked `lib/kb/` and its own ticket. Owner: Bernardo, this lane.
- "the real judgement comes from the evidence a user can see side by side": only checked against a fake and in the read-only demo, so on the signed-in live page open Return window version 2 and see "Earlier version" with "30" marked. Owner: Bernardo, this lane.
- "another source contains a pathway to see that source": only checked against a fake, so on the live page open Refund timing and follow the other source's link. Owner: Bernardo, this lane.
- Touch on a real phone: open Return window version 2 from an answer, tap "Version 1", then come back, at 320px. Owner: Bernardo, this lane.
- The evidence's rise has no film at desktop width. The read-only demo allows 20 requests a minute, and one film run asks for more, so the desktop shot is refused every time. It needs a run that isn't limited, which is a change to the locked `app/api/`. Owner: Bernardo, this lane.
- Part 1's Carbon loading spinner still turns under reduced motion, which the S1b part 2 SPEC excepts. Owner: Builder, this lane.
- On the narrowest screen, Carbon's "Another source disagrees" warning is 288px wide in a 256px column, so it sticks out past the quotes (S1b part 2 finding 1, deferred). Owner: Builder, this lane.
- The blind walk's browser never loads the Ask page's suggested questions, and the app's log shows it never asks for them, so S1b part 2 wasn't walked. Owner: Bernardo, this lane.
- S1c "Checking a quote never loses my answer or my place": only checked against a fake and in the read-only demo, so on the signed-in live page at desktop width open a quote in the panel, press Close and see the same quote with the focus on it. Owner: Bernardo, this lane.
- S1c "The quote I'm reading is exactly what the source says": only checked against a fake, so on the signed-in live page open Return window version 2 in the panel and compare its quote with the source. Owner: Bernardo, this lane.
- In the panel the Versions row still says "Version 1, this page", though the panel isn't a page (S1c finding 1, deferred). Owner: Builder, this lane.
- The panel closes when a new question replaces its answer, and it leaves the tab's title alone. No S1c criterion covers either, so the next SPEC that touches the panel should say so. Owner: Claude, this lane.
- Each Wiki request reads the index and the wiki pages twice, because `getWiki` reads them and then calls `clausesInForce`, which reads them again (S2a finding 2, deferred). It needs the locked `lib/kb/`, so it waits for the next locked change. Owner: Builder, this lane.
- "Back to the Wiki" keeps the open policy on a wide screen since S3b, but the search and the scroll are still lost (S2b finding 2, deferred). Owner: Builder, this lane.
- Touch on a real phone: open a shared Graph view link, see "View this from a larger screen", then tap "Back to the Wiki". Owner: Bernardo, this lane.
- In the Graph view, pressing a rule doesn't show what it says or link to it (S3b finding 4, deferred). Owner: Builder, this lane.
- The Graph view's title and lanes move down when loading ends, because the loading page leaves no room for the lines above them (S3b last review). Owner: Builder, this lane.
- Pressing the longest rule title at tablet width makes it bold and a line taller, so the lanes shift (S3b last review). Owner: Builder, this lane.
- In Wiki search results the policy name and "In plain words" use the same label style, so the policy reads as one more label (S2b finding 3, deferred). Owner: Builder, this lane.
- Touch on a real phone: on the Wiki at 320px, search "refund", tap a light blue policy, then "Back to policies". Owner: Bernardo, this lane.

## Decisions

2026-12-19 S4b-2b: when someone has to sign in, a panel takes the place of the question box. The daily limit's message sits at the box.
2026-12-19 S4b-2b: the newest words in the box survive signing in. The sent question is kept only when the box is empty. "Use another account" clears the question, and the panel says so first. A typed date that can't be read gives way to the date the question was last sent with.
2026-12-19 S4b-2b: a very long question shows whole on a phone, even when "Sign in" ends up below the first screen. A question left behind by someone who walks away from "Sign in" may show to the next person who signs in in that tab.
2026-12-19 S4b-2b: only a server error in Canon's own words says an attempt was free. Any other says it may still count. Both keep "Ask again". When the daily limit lifts, "Today" becomes the new day. The limit's message says "tomorrow" when that is the reader's next day.
2026-12-20 Daily limit on a wrong clock: the server says how long is left, and the page counts that instead of trusting the device's clock. A clock corrected during the wait while the computer also sleeps is a known limit, and reloading clears it. The right day is promised for clocks less than 12 hours wrong.
2026-12-20 Protected edits go in their own pull request, merged before the build that needs them.
2026-12-20 S4b-3a: on return the keyboard focus never moves, not even to the sign-in panel. Claude's call, on Bernardo's word that he takes its recommendations.
2026-12-20 S4b-3b is dropped, not built: nobody was ever identified who switches company while asking. The switcher stays, to show isolation, and switching still clears the question. The sketches are kept in `docs/sketches/company-switch/`.
2026-12-20 S1: a quote is checked in a panel beside the answer on desktop, and on the clause's own page below 66rem. Both wordings are stacked with the differences marked. No page for conflicts. The side panel is Canon's own component, with IBM's as a reference for how it behaves, not a dependency.
2026-12-20 S1: the read-only demo keeps its answer when someone leaves and comes back.
2026-12-20 S1b part 1: with no other wording to compare, the clause page lists its versions with their dates, this one marked and the other linked.
2026-12-20 S1b part 1: the blind walk runs in read-only demo mode, the way a visitor arrives, and ends on "Back to your answer".
2026-12-20 S1b part 2: the plain words lead, then any warning, then the evidence: the quote with the other wording stacked under it (opt-6). The evidence rises in at 240ms after 150ms (opt-m3).
2026-12-20 S1b part 2: part 1's loading spinner turning under reduced motion is an exception to G11 here, owed as its own fix.
2026-12-21 S1b part 2: it ships without a desktop film of the evidence's rise, owed until a film run isn't limited.
2026-12-21 S1c: the answer column narrowing as the panel opens is an exception to G11's layout-shift check, because the person's own press starts it.
2026-12-21 S1c: while the panel is open the side nav folds to its icons, so the answer keeps room at 66rem. The nav gets narrower by default too, as its own change after S1c.
2026-12-21 S2: the Wiki is two panes, policies on the left and the chosen policy's rules on the right (opt-2). On a phone the list comes first, and a search highlights the policies with matches in light blue.
2026-12-21 S2a: the Wiki lists exactly the rules Ask answers from, by the engine's own in-force rule.
2026-12-22 S2b: every Wiki row shows its plain words under the clause page's "In plain words" heading and AI label. In the read-only demo a search with no match offers "See the suggested questions", since the demo has no question box. On a phone the Wiki's search text is 16px, overriding Carbon's 14px so iOS doesn't zoom.
2026-12-22 S3: the Graph view is four lanes for one policy (opt-4), opened from the Wiki. Only "Quoted from" counts as backed by a quote. Every other link is Canon's, dashed and blue.
2026-12-22 S3: below 42rem there are no lanes, only a message to open the page on a larger screen (opt-3), because a link can be shared from a desktop to a phone.
2026-12-22 S3: a Wiki search marks the matching policies light blue at every width.

## Splits

2026-12-20 S1: S1a sends a clause to the browser, S1b is the clause page and the links to it, S1c is the panel beside the answer.
2026-12-20 S1b: part 1 is the page, the links, the warnings and the way back; part 2 is the other wording with the differences marked, and its link. Bernardo's pick, split B.
2026-12-21 S2: S2a sends the wiki's rules in force to the browser through five locked files, then S2b is the Wiki page.
2026-12-22 S3: S3a adds each rule's topics to the wiki list through three locked files, then S3b is the Graph view.
2026-12-20 S4b-3: S4b-3a keeps the Ask page as it was, then S4b-3b is the notice on switching company (dropped the same day).
