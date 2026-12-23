# Atelier status

## Next

Nothing is in progress in this lane: the next piece comes from the plan.

## Owed

- The demo list's disabled questions use the real disabled attribute, against the host file's ruling. Carbon's list item passes nothing else, so it needs its own ticket. Owner: Builder, this lane.
- An email sign-in link opens a new tab, where the question box is empty, and nothing says the question waits in the first tab. It is due before Canon sends real emails. Owner: Phase 4, this lane.
- "a clock that is wrong, and stays wrong, never keeps me blocked after the limit has lifted": only checked against a fake clock, so see Ask enable itself on the real page at midnight UTC (7:00 PM in New York). Owner: Bernardo, this lane.
- "Reload page" loses the question when the browser blocks storage, and nothing says so. Owner: Builder, this lane.
- When "Ask again" comes back over the daily limit, a screen reader may say the message twice. It needs a check by ear. Owner: Bernardo, this lane.
- A person told "This account isn't on the list" who then signs in from another tab with an account that is on it still sees that message on return. Owner: Bernardo, this lane.
- A clause with three or more versions lists only two on its page, because the clause data sends one other version. It needs a change to the locked `lib/kb/` and its own ticket. Owner: Bernardo, this lane.
- Touch on a real phone: open Return window version 2 from an answer, tap "Version 1", then come back, at 320px. Owner: Bernardo, this lane.
- The evidence's rise has no film at desktop width. The read-only demo allows 20 requests a minute, and one film run asks for more, so the desktop shot is refused every time. It needs a run that isn't limited, which is a change to the locked `app/api/`. Owner: Bernardo, this lane.
- Part 1's Carbon loading spinner still turns under reduced motion, which the S1b part 2 SPEC excepts. Owner: Builder, this lane.
- On the narrowest screen, Carbon's "Another source disagrees" warning is 288px wide in a 256px column, so it sticks out past the quotes (S1b part 2 finding 1, deferred). Owner: Builder, this lane.
- The blind walk's browser never loads the Ask page's suggested questions, and the app's log shows it never asks for them, so S1b part 2 wasn't walked. Owner: Bernardo, this lane.
- In the panel the Versions row still says "Version 1, this page", though the panel isn't a page (S1c finding 1, deferred). Owner: Builder, this lane.
- The panel closes when a new question replaces its answer, and it leaves the tab's title alone. No S1c criterion covers either, so the next SPEC that touches the panel should say so. Owner: Claude, this lane.
- "Back to the Wiki" keeps the open policy on a wide screen since S3b, but the search and the scroll are still lost (S2b finding 2, deferred). Owner: Builder, this lane.
- Touch on a real phone: open a shared Graph view link, see "View this from a larger screen", then tap "Back to the Wiki". Owner: Bernardo, this lane.
- In Wiki search results the policy name and "In plain words" use the same label style, so the policy reads as one more label (S2b finding 3, deferred). Owner: Builder, this lane.
- Touch on a real phone: on the Wiki at 320px, search "refund", tap a light blue policy, then "Back to policies". Owner: Bernardo, this lane.
- The read-only demo shows a settled question as open, because decisions name a person and need a sign-in to read. It matters once real decisions are committed. Owner: Bernardo, this lane.
- A clause can only carry one disagreement's mark. If one clause is ever in two, an answer could cite the second one's other side alone and still pass the check. No clause is in two today. Older than PR 102, and the fix is in the locked `engine/`. Owner: Bernardo, this lane.
- See two new pages in the running app: one eval question with "See the evidence" open, and Ask with its bookshelf on a window at least 1312px wide. Owner: Bernardo, this lane.
- A test that changes only which rule it names can't be told from the one a run was made with, because runs don't save it. Then the page could name the wrong rule. The fix is in the locked `engine/`. Owner: Bernardo, this lane.
- The evidence on an eval question doesn't show what the test objected to. The S8 SPEC doesn't ask for it. Owner: Bernardo, this lane.

## Decisions

2026-12-23 Ask starts at the same left edge as the other pages, with a bookshelf beside the question (opt-3): one book for each policy, for decoration only.
2026-12-23 S8: every eval question opens its own page with one sentence for why it passed or failed, and the evidence folded behind one line (opt-c). The verdict always has words beside its icon. Four `lib/kb/` places changed on Bernardo's yes ("yes to both"), and the lock is on.
2026-12-23 The model gets both sides of an open disagreement or neither: when both don't fit, the next clause takes the place. `engine/retrieve.ts` changed on Bernardo's "Fix the gap", with a paid run, and the lock stayed on.
2026-12-23 The review of PRs 79 to 97: on Bernardo's "Fix all of them", its fixes change four `engine/` and `lib/kb/` places in one pull request (`docs/specs/audit-4-fixes.md`). An old eval run is scored by the rules of its own day.
2026-12-23 The model sees the question a person was answering, read from the heading of their answer file. It can't be quoted, and the prompt says to take nothing from it as fact. `engine/` changed on Bernardo's yes ("Ok do it."), and the lock was put back in the same pull request.
2026-12-23 The responder moves from Sonnet 5.5 to Sonnet 5.6, on Bernardo's word: "yes unlock the engine and let's test sonnet 5.6", then "yes on the brightwater run". On the same Halden questions it passed 47 of 48, where 5.5 passed 45. Effort is low, the lowest there is, and `max_tokens` is 2,000 because thinking counts toward it. The lock was put back in the same pull request.
2026-12-23 B3, part 3: the demo shows Halden's new run and keeps the Brightwater answers it had, because the new run answers for November 22 and every one of its questions would carry a date note.
2026-12-23 Sources fold away inside every AI answer: closed at first, all at once when opened, slow, and the closed line always says when sources disagree or a person settled it. It replaces the yellow box. B3's settled look (option 2, inside the person's quote) ships in the same pull request, because it sits in the part that opens.
2026-12-23 B3, part 1: a person's answer stands in for both documents before the model sees anything, so the prompt didn't change. The conflict stays open and names the answer in `settled_by`. Six `engine/` and four `lib/kb/` files changed on Bernardo's yes, and the lock was put back in the same pull request.
2026-12-23 B2: a person's answer is in force from the day it was given, so a question about an earlier day is still handed off. Halden's test questions now ask as of 2026-12-23. The gift card question stays as filed, because its decision lives in `review/`.
2026-12-23 B1: a written answer becomes a source through its own command, not on Save, so Save still writes only to `review/`. The file leaves out the person's email. Answers to sources that disagree wait. Three `engine/` files changed on Bernardo's yes, and the lock was put back in the same pull request.
2026-12-23 S6b: a decision names its question by id, not a wiki page. Settled questions leave the counts and stand under "Settled". Four `lib/kb/` files changed on Bernardo's yes, and the lock was put back in the same pull request.
2026-12-23 S6a: a question is settled three ways: a document is right, the person's own answer, or closed without one and with a reason. "Follow up on a date" is dropped, because an unsettled question already stays open. Claude's recommendation, on Bernardo's word: "I accept all your recommendations".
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
2026-12-22 S3: below 42rem the Graph view has no table, only a message to open the page on a larger screen (opt-3), because a link can be shared from a desktop to a phone.
2026-12-22 S3: a Wiki search marks the matching policies light blue at every width.
2026-12-22 S3c: the Graph view shows one policy, opened from the Wiki, as a table and not lanes with lines (opt-4). Only "Quoted from" counts as backed by a quote, with a check mark. Every other link is Canon's, with a blue link mark, and a legend says so. The pressed rule's words and links stand in a column on the right from 1200px, and under the table below that (opt-2).

## Splits

2026-12-20 S1: S1a sends a clause to the browser, S1b is the clause page and the links to it, S1c is the panel beside the answer.
2026-12-20 S1b: part 1 is the page, the links, the warnings and the way back; part 2 is the other wording with the differences marked, and its link. Bernardo's pick, split B.
2026-12-21 S2: S2a sends the wiki's rules in force to the browser through five locked files, then S2b is the Wiki page.
2026-12-22 S3: S3a adds each rule's topics to the wiki list through three locked files, then S3b is the Graph view.
2026-12-20 S4b-3: S4b-3a keeps the Ask page as it was, then S4b-3b is the notice on switching company (dropped the same day).
