# Atelier host: Canon

## Design system

- Kind: package
- Package: @carbon/react@1.121.0
- Wrappers: components
- Look up parts: https://react.carbondesignsystem.com/

## Approved and legacy

- approved: @carbon/react components | why: Carbon v11 is the decided design system, with no other component library beside it
- approved: Carbon's icon and pictogram packages | why: icons and pictograms come from npm, never exported from Figma
- approved: components/shell/AppShell.tsx | why: every company page sits inside this one Carbon UI shell
- approved: components/providers/KbClientProvider.tsx | why: the only way UI code gets data, so stories never reach the network
- approved: components/answer/AnswerCard.tsx | why: live and recorded answers render the same card
- approved: components/answer/CopyForHuman.tsx | why: the one handoff action, shared by the card, the failures and the live page
- approved: components/ask/RetryButton.tsx | why: the shared retry and countdown, which stays focusable while disabled
- approved: components/answer/_alignment.scss | why: the one measured rule for any icon and label pair or pill that Canon adds
- legacy: Appendix A of the plan (the S4 SPEC draft) | instead: the SPECs in docs/specs, which win wherever they differ

## Tokens

- Use: semantic
- Source: theme/canon-theme.ts
- Never: raw hex, px or rem values, the IBM color palette, or a --cds- token where a --canon- one exists

## Breakpoints

- sm = 375px | host: Carbon sm, which starts at 320px
- md = 768px | host: Carbon md, which starts at 672px
- lg = 1280px | host: Carbon lg, which starts at 1056px

## Spacing scale

- Unit: px
- Scale: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160
- Parts prefix: cds--
- Source: theme/figma-snapshot.json

## Protected paths

- engine/ | why: the answering engine and its cost guardrails, built and tested first, then locked
- app/api/ | why: the API routes hold the sign-in gate, the rate limits and the daily budget
- lib/kb/ | why: the data client and fixtures that keep each company's content apart
- auth/ | why: sign-in, the allowlist and the per-person limits
- raw/ | why: source documents are immutable, and every quote is checked against them

## Commands

- Lint: npm run lint
- Typecheck: npm run typecheck
- Test: npm test
- E2E: npm run test:storybook
- Build: npm run build

## Glossary

- Company | means: one customer's separate space; the code says tenant, the interface always says company
- Clause | means: one versioned rule copied word for word from a source; the only text an answer may quote
- Quote | means: a clause's exact words on the answer card, labelled "Quoted from source"; the code says citation
- Source | means: an original document a clause came from
- As of | means: the date a question is asked for, which decides the clauses in force
- Handoff | means: Canon passes the question to a person instead of answering; never "escalated" in the interface, though the code says escalate
- Person | means: whoever takes a question Canon hands off; never "human" in the interface
- Copy for a person | means: the button that copies the question, its date and the reason, never "Copy for a human"
- Grounding check | means: the code check that every quote matches its clause exactly
- Conflict | means: two sources that disagree, always shown and never settled by Canon
- Old policy | means: a clause more than 365 days old on the as-of date
- Last updated | means: the day the current version of a cited policy took effect
- Suggested question | means: a question with a saved answer in the read-only demo; never "recorded question"
- Decision | means: a reviewer's approve, reject or override, kept forever
- Eval | means: a scored run of the fixed test questions

## Contradictions

- Page title styling | found: the same heading-04 block written out in components/ask/demo.module.scss, components/ask/live.module.scss and components/shell/shell.module.scss, inline styles without letter spacing in app/not-found.tsx, while components/answer/answer.module.scss has a type mixin that only it uses | ruling: the shared type mixin everywhere; the three copies and the inline styles are legacy and get replaced, never copied
- Hand-typed sizes | found: components/shell/shell.module.scss says nothing in it is a hand-typed layout number, yet it has a 1px divider, a 40rem text width and 5rem pictograms; structural lines elsewhere use the 2px hairline token | ruling: the rule stays, with three exceptions allowed by name, hairlines (the 1px divider), reading widths (the 40rem text width) and the 5rem empty state pictogram; anything else hand-typed is flagged
- Date line | found: the answer card says "Today, (date) (UTC)" or "Answering as of (date)" in components/answer/answer.ts, the failed request says "As of (date)" even for today in components/ask/FailedRequest.tsx | ruling: every answer says "As of today, (date) (UTC)", or "As of (date)" for any other day, and gives the date each cited policy was last updated, since policies are written on different days; "Last updated" replaces the label "Effective from" and means the day the current version took effect
- Disabled controls | found: buttons stay focusable with aria-disabled in components/ask/RetryButton.tsx and components/ask/LiveAsk.tsx, the demo questions use the real disabled attribute and then rescue the focus in components/ask/DemoList.tsx | ruling: a disabled control stays focusable with aria-disabled and says why; the real disabled attribute and focus rescue in the demo list are legacy
- Empty states | found: a pictogram, title and text in components/shell/EmptyState.tsx, one plain line of text in components/ask/DemoList.tsx | ruling: an empty page gets the full empty state (pictogram, title and text), an empty list gets one plain line
- Person or human | found: "Copy for a human" in components/answer/CopyForHuman.tsx, "a clear handoff to a person" in components/shell/sections.ts and "A person needs to look at this one" in components/answer/answer.ts | ruling: person, never human, so the button becomes "Copy for a person"
- Handoff or escalated | found: the interface says handoff in components/shell/sections.ts, the plan for the Evals screens tags a result "escalated" in docs/plans/phase-2.md | ruling: handoff everywhere, and the Evals plan's "escalated" is renamed
- Recorded or suggested questions | found: "recorded questions" in components/ask/DemoList.tsx, "suggested questions" in lib/kb/demo.ts, which is locked | ruling: suggested, so the demo list's word changes
- Override | found: "mark authoritative (override with expiry)" in docs/PLAN.md section 5, approve, reject or override with no expiry field in lib/kb/types.ts | ruling: overrides expire, as the plan says, and the code gains an expiry when that step is built
- Where review status lives | found: a review field in page frontmatter in docs/PLAN.md section 3.2; only in review/(company)/decisions.jsonl in the plan's own decisions log (2026-11-22) and in CLAUDE.md, and npm run lint fails a page that has the field (engine/lint.ts, which is locked) | ruling: the app's policy page shows everything about a policy, its review status included; each decision stays saved in review/(company)/decisions.jsonl, which the page reads, and never in frontmatter
- Public or private repo | found: private until 1.0.0 in docs/PLAN.md and RELEASING.md, public until the demo is ready in README.md, and public on GitHub today | ruling: the repo stays public, and the private until 1.0.0 lines in the plan and release notes are out of date

## Review

- major: a policy shown without its date
- major: a claim stated with no source quoted
- major: a way to reach a person that can't be found or tapped
- major: any change inside a protected folder (engine/, app/api/, lib/kb/, auth/, raw/)
- quiet: theme/canon-tokens.css | why: generated from theme/canon-theme.ts by npm run theme:css
- quiet: theme/figma-snapshot.json | why: values read from Figma, held by the drift test
- quiet: lib/kb/fixtures/ | why: mostly generated by npm run fixtures:build, and locked
- quiet: demo/responses.json | why: recorded answers copied by npm run demo:build
- quiet: evals/*/runs/ | why: saved eval runs, kept as they were scored
- Minor cap: 5

## Team constraints

- Prove the architecture, not app polish: when a choice trades architecture clarity for polish, pick clarity.
- One company never links to, reads or quotes another company's files.
- Only the compile workflow writes wiki/, and agents never write approvals in review/.
- Changing a protected path or regenerating the fixtures needs a plain Claude Code session and the owner's OK.
- Builds, stories and tests run in mock mode, with no model calls and no live eval runs.
- The responder stays pinned to claude-sonnet-5-6 at low effort, with no model picker or fast mode.
- A feature that calls a model adds a line to the plan's cost table first.
- No Carbon override ships without the owner's call, made one by one.
- A SPEC estimated over 350 source lines is split or trimmed before its build, and the cap is about 400.
- npm run lint checks the wiki, not the code: Canon has no eslint or prettier.
- npm run check:evals and bash tests/release-notes/check.sh have to pass too, beside the commands above.
- Every change is added under Unreleased in CHANGELOG.md, and no tag is made or pushed without the owner's go.
- Release notes and interface copy are plain English with no em dashes.

## Saved data

- Live site: the public demo keeps two counts in an Upstash Redis store, and nothing else is saved (docs/hosting.md)
- Previews: can't save | the store is connected to `canon` for Production only, and live questions are on there only
