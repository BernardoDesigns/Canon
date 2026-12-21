# SPEC: S1b part 2, the other wording on the clause page

Status: shipped 2026-12-20, PR #62

## Goal

Someone checking a quote sees the other wording under it, the version before or after or the source that disagrees, with what differs marked, and can open it.

Core task: Canon has told you customers have 14 days to return something. Find out how many days they had under the rule before.
Core task done when: "Earlier version"
Form after an edit: none, the clause page has no form to edit
Focus when gone: Try again goes when the clause loads, focus lands on the clause's title
Button version: the comparison, its marks and its links are plain code. Model needed for: nothing, build the button

The plain words were written by a model when the wiki was compiled, long before the page opens, and part 1 already shows them with their AI label. None of the six AI states applies to them on this page: pending, failed and answers with actions need a model running while you read, and none does; low confidence is the "Unverified" label part 1 shows; overridden happens through review, in S6; out of scope belongs to answers, not to clauses. This settles the line part 1 owed (finding 5).

## User and core tension

User: someone who just got an answer and wants to check it before relying on it
Arrives from: a quote on an answer, signed in as for asking, or with no sign-in in the read-only demo

The plain words lead, then any warning, then the evidence: the quote and the other wording. Where the two pull apart, the meaning comes first and the evidence is one scroll below. The owner set this order with the opt-6 pick on 2026-12-20, replacing "the quote stays first" agreed earlier in this interview.

Promises:

- the real judgement comes from the evidence a user can see side by side, where the wordings differ, not just a quote
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "Earlier version" + "30 days"
- another source contains a pathway to see that source
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "Another source" + "Refund timing (Terms of Service)" + "terms-of-service.md"
- The quote I'm reading is exactly what the source says.
  Check: `npm run test:storybook -- tests/storybook/clause-page.spec.ts` | against: fake
  Kept when: "Items may be returned within 14 days of delivery"

The owner said all five of part 1's and this part's promises can never break, and picked these three for this SPEC. Part 1's other two stay held by part 1's tests.

## Acceptance criteria

- [ ] When there's another wording, it sits under the quote with the differences marked. When there isn't, the page shows the source instead.
- [ ] The other wording links to its own page.
- [ ] Its label reads "Earlier version, until <date>", "Newer version, from <date>" or "Another source". Under "Another source" are the other clause's name, as that link, and its source file.
- [ ] Between two versions, the words that differ are marked in both wordings. Between two sources, the two values the conflict names are marked, for example "10 business days" and "5 days".
- [ ] If those values can't be found in a quote, nothing is marked there, and both wordings still show.
- [ ] A mark is shown by an underline as well as a colour, so it doesn't rely on colour alone.
- [ ] Inside the marks, the quote's characters are unchanged from the source.
- [ ] A clause with one version and no conflict says "No change since <date>" under the quote, and keeps its Source and Versions sections.
- [ ] When there's a comparison, each wording's caption shows its own dates and source file, and the Source and Versions sections are left out.
- [ ] Nothing on the page can be lost by leaving it. "Back to your answer" works from a clause and from the other wording's page alike.
- [ ] On a phone 320px wide, both wordings and their marks wrap with no sideways scroll.
- [ ] Nothing new is announced, and the focus doesn't move when the page loads. It behaves as in part 1. announced: nothing new. focus: stays
- [ ] The page reads in this order: title and status, the plain words in larger text with a blue edge and the AI label, any warning, then "The evidence" heading over the quote and the other wording.
- [ ] With reduced motion on, the evidence shows at once, with no rise.

## States to cover

- default
- newer version
- sources disagree
- no change
- nothing marked
- hover
- focus
- least room
- shortest content
- longest string
- missing optional fields
- one item
- empty | does not apply: a clause always has a quote
- selected | does not apply: nothing on the page can be selected

Every one at phone and desktop width, in light and dark.

## Data to cover

- Longest realistic string: the other wording of Refund timing (Terms of Service), 162 characters (`halden-goods/clauses/refund-timing-terms@v1`). Covered by "longest string"
- Shortest: Refund timing (shipping page), 54 characters (`halden-goods/clauses/refund-timing-shipping@v1`). Covered by "shortest content"
- Missing optional fields: no other wording and no conflict, true of most clauses. Covered by "missing optional fields" and "no change"
- Other wordings: 0 is "no change", where a clause says "No change since"; 1 is "one item", the default. More never happens, because the clause data sends one other wording. Three or more versions is owed in docs/atelier-status.md
- Fixture source: `fixtureClient` in `lib/kb/fixtures/`, the compiled wiki of the demo companies, which the owner accepted as the data for this proof of concept on 2026-12-20

## Motion to cover

- evidence-rise | state: default | starts: page load | primary: Back to your answer

## Visual baseline

The motion, from the sketch's settings: "The evidence" rises 16px and fades in over 240ms, 150ms after the page loads, with `cubic-bezier(0.2, 0, 0.38, 0.9)`, in every state that shows it. Off with reduced motion.

The part 1 clause page as it is on `main`. The picked sketch, opt-6 with motion m3, sets the order. The comparison keeps the look of opt-5 in docs/sketches/clause-page/.

Sketch: docs/sketches/clause-plain-words/

## Out of scope and protected paths

Out of scope:

- The panel beside the answer and its slide (S1c). Until then quotes open this page on desktop too
- Listing three or more versions, which needs a change to the locked `lib/kb/` and is owed in docs/atelier-status.md
- Policy, topic and source pages, search and a list of clauses (S2)
- A page for conflicts (dropped by the owner, 2026-12-20)
- Any model call
- New npm packages. The word comparison is written in Canon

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
- G11 Motion | exception: part 1's Carbon loading spinner still turns under reduced motion. This build doesn't touch it, and it is owed as its own fix.

G9: about 300 source lines (214 x 1.4). Stop and ask past 350.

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
- A hand check in the real app, run by Claude first: from an answer, open Return window version 2, see "Earlier version" with the differences marked, open Version 1, and come back. On the signed-in live page this needs `AUTH_ALLOWLIST` and `AUTH_SECRET`, both set in `.env.local`
- A real phone at 320px: both wordings wrap with no sideways scroll

## Open questions

none
