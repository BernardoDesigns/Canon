<!-- atelier:host start (written from docs/atelier-host.md by Atelier's host-check.py --write; change that file, not this block) -->
## Atelier

- Design system: package @carbon/react@1.121.0, this repo's wrappers in components. A part the package has is not missing because the component manifest doesn't list it. Look parts up in https://react.carbondesignsystem.com/.
- Copy these: @carbon/react components (Carbon v11 is the decided design system, with no other component library beside it); Carbon's icon and pictogram packages (icons and pictograms come from npm, never exported from Figma); components/shell/AppShell.tsx (every company page sits inside this one Carbon UI shell); components/providers/KbClientProvider.tsx (the only way UI code gets data, so stories never reach the network); components/answer/AnswerCard.tsx (live and recorded answers render the same card); components/answer/CopyForHuman.tsx (the one handoff action, shared by the card, the failures and the live page); components/ask/RetryButton.tsx (the shared retry and countdown, which stays focusable while disabled); components/answer/_alignment.scss (the one measured rule for any icon and label pair or pill that Canon adds).
- Never copy these, even though they exist: Appendix A of the plan (the S4 SPEC draft), use the SPECs in docs/specs, which win wherever they differ instead.
- Tokens: use the semantic layer, from theme/canon-theme.ts. Never use raw hex, px or rem values, the IBM color palette, or a --cds- token where a --canon- one exists directly.
- Breakpoints: Atelier sm = 375px (here: Carbon sm, which starts at 320px), Atelier md = 768px (here: Carbon md, which starts at 672px), Atelier lg = 1280px (here: Carbon lg, which starts at 1056px).
- Spacing: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160 px, from theme/figma-snapshot.json. A gap off this scale needs a reason in the SPEC.
- Protected, never edited by a build: engine/ (the answering engine and its cost guardrails, built and tested first, then locked); app/api/ (the API routes hold the sign-in gate, the rate limits and the daily budget); lib/kb/ (the data client and fixtures that keep each company's content apart); auth/ (sign-in, the allowlist and the per-person limits); raw/ (source documents are immutable, and every quote is checked against them).
- Commands: lint `npm run lint`, typecheck `npm run typecheck`, test `npm test`, e2e `npm run test:storybook`, build `npm run build`.
- Words: Company means one customer's separate space; the code says tenant, the interface always says company; Clause means one versioned rule copied word for word from a source; the only text an answer may quote; Quote means a clause's exact words on the answer card, labelled "Quoted from source"; the code says citation; Source means an original document a clause came from; As of means the date a question is asked for, which decides the clauses in force; Handoff means Canon passes the question to a person instead of answering; never "escalated" in the interface, though the code says escalate; Person means whoever takes a question Canon hands off; never "human" in the interface; Copy for a person means the button that copies the question, its date and the reason; the code still says "Copy for a human"; Grounding check means the code check that every quote matches its clause exactly; Conflict means two sources that disagree, always shown and never settled by Canon; Old policy means a clause more than 365 days old on the as-of date; Last updated means the day the current version of a cited policy took effect; Suggested question means a question with a saved answer in the read-only demo; never "recorded question"; Decision means a reviewer's approve, reject or override, kept forever; Eval means a scored run of the fixed test questions.
- Page title styling: the shared type mixin everywhere; the three copies and the inline styles are legacy and get replaced, never copied
- Hand-typed sizes: the rule stays, with three exceptions allowed by name, hairlines (the 1px divider), reading widths (the 40rem text width) and the 5rem empty state pictogram; anything else hand-typed is flagged
- Date line: every answer says "As of today, (date) (UTC)", or "As of (date)" for any other day, and gives the date each cited policy was last updated, since policies are written on different days; "Last updated" replaces the label "Effective from" and means the day the current version took effect
- Disabled controls: a disabled control stays focusable with aria-disabled and says why; the real disabled attribute and focus rescue in the demo list are legacy
- Empty states: an empty page gets the full empty state (pictogram, title and text), an empty list gets one plain line
- Person or human: person, never human, so the button becomes "Copy for a person"
- Handoff or escalated: handoff everywhere, and the Evals plan's "escalated" is renamed
- Recorded or suggested questions: suggested, so the demo list's word changes
- Override: overrides expire, as the plan says, and the code gains an expiry when that step is built
- Where review status lives: pending, ask the owner before a build touches it (found: a review field in page frontmatter in docs/PLAN.md section 3.2; only in review/(company)/decisions.jsonl in the plan's own decisions log (2026-11-22) and in CLAUDE.md, and npm run lint fails a page that has the field (engine/lint.ts, which is locked)).
- Public or private repo: the repo stays public, and the private until 1.0.0 lines in the plan and release notes are out of date
- Review: list at most 5 minor findings, the rest as a count. Major here also means: a policy shown without its date; a claim stated with no source quoted; a way to reach a person that can't be found or tapped; any change inside a protected folder (engine/, app/api/, lib/kb/, auth/, raw/). No minor or major findings on: theme/canon-tokens.css (generated from theme/canon-theme.ts by npm run theme:css); theme/figma-snapshot.json (values read from Figma, held by the drift test); lib/kb/fixtures/ (mostly generated by npm run fixtures:build, and locked); demo/responses.json (recorded answers copied by npm run demo:build); evals/*/runs/ (saved eval runs, kept as they were scored).
- Team: Prove the architecture, not app polish: when a choice trades architecture clarity for polish, pick clarity.
- Team: One company never links to, reads or quotes another company's files.
- Team: Only the compile workflow writes wiki/, and agents never write approvals in review/.
- Team: Changing a protected path or regenerating the fixtures needs a plain Claude Code session and the owner's OK.
- Team: Builds, stories and tests run in mock mode, with no model calls and no live eval runs.
- Team: The responder stays pinned to claude-sonnet-5-5, with no model picker, extended thinking or fast mode.
- Team: A feature that calls a model adds a line to the plan's cost table first.
- Team: No Carbon override ships without the owner's call, made one by one.
- Team: A SPEC estimated over 350 source lines is split or trimmed before its build, and the cap is about 400.
- Team: npm run lint checks the wiki, not the code: Canon has no eslint or prettier.
- Team: npm run check:evals and bash tests/release-notes/check.sh have to pass too, beside the commands above.
- Team: Every change is added under Unreleased in CHANGELOG.md, and no tag is made or pushed without the owner's go.
- Team: Release notes and interface copy are plain English with no em dashes.
<!-- atelier:host end -->
