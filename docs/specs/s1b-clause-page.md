# SPEC: S1b the clause page

Status: shipped 2026-12-20, PR #60

## Goal

Someone who reads an answer can open any quote on it, see the exact words, whether the rule holds and what to compare it with, and come back to the answer where they left it.

Core task: Canon has told you how many days customers have to return something. Check the exact words of the rule it quoted, and whether it is still in force.
Core task done when: "Back to your answer"
Form after an edit: none, this page has no form, and the question box on Ask already keeps what is typed
Focus when gone: Try again goes when the clause loads, focus lands on the clause's title
Button version: opening a clause is a plain link to a page. Model needed for: nothing, build the button

## User and core tension

User: someone who just got an answer and wants to check it before relying on it
Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo

In practice that is often a person reviewing Canon as a portfolio piece. It is a judgement the owner agreed to, not research. They want proof without losing the answer they are checking. Where the two pull apart, the answer stays reachable in one press.

Promises:

- The quote I'm reading is exactly what the source says.
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "Items may be returned within 14 days of delivery"
- I can always tell if this rule is no longer in force, or if another source disagrees.
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "This version is no longer in force"
- Checking a quote never loses my answer or my place.
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "Back to your answer"

The owner's fourth promise, "I never see another company's rules", was proven against the real wiki in S1a. Here it is the "no such clause" criterion.

## Acceptance criteria

- [ ] Each quote on an answer is named by its clause's real title and version, and that name is a link to the clause's page. This works in the demo too.
- [ ] The page shows the exact quote first, then the plain words with the AI label, the dates, and the policy's name as plain text.
- [ ] With no other wording, the page lists the clause's versions with their dates, this one marked and the other linked to its own page.
- [ ] A warning above the quote says when the rule has ended, when another source disagrees, or when it needs review. "Unverified" is a small label before the sentence it applies to.
- [ ] "Back to your answer" returns to the answer as you left it, at the same place, with the keyboard focus on the quote you opened.
- [ ] Someone who opens the page from a shared link sees "Ask a question" instead, since there's no answer to go back to.
- [ ] The demo keeps its picked question and answer when you leave and come back. A reload clears them.
- [ ] A clause that doesn't exist and one from another company show the same message: "No such clause for this company."
- [ ] If the clause can't load, the page says why and offers "Try again". Signed out, it offers "Sign in" and returns to the same clause.
- [ ] Opening a clause never uses up a question.

## States to cover

- default
- empty | does not apply: the page always holds one clause or one message
- least room
- selected | does not apply: nothing on the page is selected
- shortest content
- longest string
- missing optional fields
- nothing to compare
- older version to compare
- replaced rule
- two sources that disagree
- needs review with an unverified sentence
- rule in two documents
- opened from an answer
- opened from a shared link
- loading
- can't load
- too many requests
- signed out
- not on the list
- no such clause

Every one at phone and desktop width, in light and dark.

## Data to cover

- Longest realistic string: a quote, 250 characters (`halden-goods/clauses/data-collected@v1`). Covered by "longest string"
- Shortest quote: 61 characters (`halden-goods/clauses/refund-timing-shipping@v1`). Covered by "shortest content"
- Missing optional fields: no other wording, true of most clauses. Covered by "nothing to compare"
- No list is shown. A rule in two documents, the most any has today, is `halden-goods/clauses/damaged-or-wrong-items@v1`. Covered by "rule in two documents"
- Fixture source: `fixtureClient` in `lib/kb/fixtures/`, which S1a's tests hold equal to the real route

## Motion to cover

none, no motion

## Visual baseline

The picked sketch, opt-5, in its phone form at every width until S1c adds the panel. The answer card and the Ask pages otherwise look as they do on `main`, apart from the clause names becoming links.

Sketch: docs/sketches/clause-page/

## Out of scope and protected paths

Out of scope:

- Two criteria of the approved list, moved to S1b part 2 by the owner's split (split B, 2026-12-20), word for word: "When there's another wording, it sits under the quote with the differences marked. When there isn't, the page shows the source instead." and "The other wording links to its own page." Until then the page shows the source for every clause
- The panel beside the answer and its slide (S1c). Until then quotes open this page on desktop too
- A page for conflicts (dropped by the owner, 2026-12-20)
- Policy, topic and source pages, search and a list of clauses (S2)
- Keeping the demo's answer through a reload
- Canon's own sign-in pages (their own ticket, before 1.0)
- New npm packages

Rulings that carry over:

- S4b-3a says the keyboard focus never moves on return. "Back to your answer" is the one exception. Coming back by the menu still moves nothing
- "The read-only demo keeps nothing" is replaced: it keeps its answer, like the live page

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
- G9 PR hygiene | exception: the owner chose split B on 2026-12-20, knowing it puts part 1 at about 370 source lines, so stop and ask past 400
- G10 Taste
- G11 Motion

G9: about 370 source lines (264 x 1.4). Stop and ask past 350.
Split: PR 1 the clause page, its links, its warnings and the return to the same quote (S1b part 1); PR 2 the other wording, its link and the marked differences (S1b part 2); PR 3 the panel beside the answer (S1c)
Riskiest slice: coming back to the same quote on the answer. Why riskiest: if the place can't be kept, checking a quote costs the reader their answer, and the page defeats its purpose.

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
- A hand check in the real app in mock mode, run by Claude first: ask, open a quote, open the other wording, and come back

## Open questions

none
