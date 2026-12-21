# SPEC: S2a wiki data

Status: shipped 2026-12-21, PR #68

## Goal

The browser can ask Canon for a company's whole wiki in one call: every rule in force today, each with what the Wiki page needs to list it under its policy, search it and flag it. Nothing on screen changes until S2b uses it.

Core task: none, visual-only
Proof: `npx vitest run tests/api/wiki.test.ts` reads the real wiki and source files through the real route
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes

## User and core tension

User: someone checking what Canon knows, often a reviewer looking at Canon as a portfolio piece
Arrives from: Wiki in the side nav, signed in, or with no sign-in in the read-only demo

They want the whole wiki at once so they can scan and search it, and must never be shown a rule that has ended or one that belongs to another company.

Promises:

- I never see another company's rules.
  Check: `npx vitest run tests/api/wiki.test.ts` | against: real
  Kept when: "halden-goods/clauses/returns-window@v2"
- Every rule I'm shown is in force today, and I can tell when sources disagree or it changed.
  Check: `npx vitest run tests/api/wiki.test.ts` | against: real
  Kept when: "Refund timing: 10 business days vs 5 days"

## Acceptance criteria

- [ ] One call returns every rule in force today, each with its title, policy, plain words, exact quote, the date it took effect, and the name its clause page is opened by.
- [ ] Each rule says whether sources disagree about it, whether it changed (an earlier version exists), and whether a person still has to check it.
- [ ] A replaced version is not listed, and so no policy without a rule in force shows up. Halden gets 37 rules under 8 policies, Brightwater 25 rules under 7.
- [ ] Reading it needs the same sign-in as asking. The read-only demo is open to everyone. An unknown company gets "No such knowledge base."
- [ ] It never calls the model and never uses up one of the day's 25 questions.
- [ ] Storybook's test data returns the same list as the route, and its loading, error and empty cases work.
- [ ] Nothing on screen changes yet.

## States to cover

Nothing visible: the data arrives here, and S2b draws it.

- rule with an earlier version
- sources disagree
- needs review
- policy with no rules in force
- longest string
- many items
- empty
- unknown company

## Data to cover

- Longest realistic string: a rule title, "Return window for orders delivered before March 1, 2026", 54 characters (`wiki/halden-goods/index.md`). Covered by "longest string"
- Every rule in force has a title, policy, quote and start date, so no field is ever left out
- Storybook's empty case returns no rules. Covered by "empty"
- The most rules is Halden's 37. Covered by "many items"
- Fixture source: the real pages in `wiki/` and `raw/`, and the copies of them in `lib/kb/fixtures/`

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/wiki-navigator/

## Out of scope and protected paths

Out of scope:

- The Wiki page, its two panes, the search and the phone highlight (S2b)
- Policy, topic and source pages
- Rules that have ended, and future versions
- Regenerating `lib/kb/fixtures/`

Five protected files change. The owner approved them by name on 2026-12-21 and opened the lock for this build:

- `app/api/[tenant]/wiki/route.ts` (new): the address the browser asks
- `lib/kb/server.ts`: reads the rules in force
- `lib/kb/client.ts`: asks for them
- `lib/kb/types.ts`: describes them
- `lib/kb/fixtures/index.ts`: the same in Storybook

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`, except the file named above
- `lib/kb/`, except the files named above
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

G9: about 140 source lines (100 x 1.4). Stop and ask past 350.
Split: PR 1 send the wiki to the browser (S2a); PR 2 the Wiki page (S2b)
Riskiest slice: sending the wiki to the browser. Why riskiest: if it lists a rule that has ended, or one from the other company, the page shows it as true.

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
- The lock in `.claude/lane-rules.json` is closed again before the pull request opens

## Open questions

none
