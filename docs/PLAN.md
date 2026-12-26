---
title: Knowledge Base prototype, execution plan
status: draft v1
updated: 2026-11-24
build_tool: Atelier (/build loop) + plain Claude Code for the engine
---

# Knowledge Base prototype: execution plan

Working name: **Canon** (a canon is the authoritative body of texts everyone answers from). Easy to rename later.

## 1. What we're building, in one paragraph

An open source toolkit that turns a pile of documents (policies, ToS, handbooks, product docs) into a **compiled, versioned, cited knowledge base** that people and AI responders can trust. Claude Code compiles raw sources into a linked wiki. A Next.js app lets you browse that wiki like a lightweight Obsidian, ask questions and get answers that quote the exact clause, review what the system "believes" before it goes live, and measure how good the answers are. It ships with two fictional demo tenants so the repo shows multi-client isolation out of the box.

**The goal is to prove the architecture, not to polish the app or chase accuracy.** Success means a reviewer can see each of these work, in the app and in the tests:

1. Compile: raw sources become a linked, versioned wiki with provenance on every claim
2. Grounding: every answer quotes a clause verbatim, checked in code, or escalates
3. Versioning: "as of" questions get the clause that was in force on that date
4. Isolation: one tenant can never see another's content (canary test passes)
5. Review: a human can approve, reject or override what the system believes
6. Swappable models: the provider is one interface, so local models drop in for v2

Accuracy numbers on the eval dashboard are there to show the measuring works, not to hit a target.

The metaphor carries through the whole product:

| Layer | Law firm | In Canon |
|---|---|---|
| RAW | The law library. Nobody writes in the books | `raw/<tenant>/`, immutable source files |
| Wiki | The paralegal's briefing binder | `wiki/<tenant>/`, pages Claude writes and maintains |
| Schema | The firm's style manual | `CLAUDE.md` and `docs/wiki-schema.md`, the rules for both |
| Responder | The front desk associate who only answers from the binder and cites the page | Chat + API |
| Review | The partner who signs off on the binder | Review console |
| Evals | The bar exam, retaken after every change | Eval dashboard |

## 2. Scope decisions (locked)

| Decision | Choice |
|---|---|
| Positioning | Generic toolkit, demoed with two quick fictional datasets |
| Models, v1 | Claude only. Compile runs in Claude Code (covered by Max). The app's responder is **fixed on Claude Sonnet 5.6** via the Anthropic API: reliable structured output at about 1.6¢ a question, which is all the architecture proof needs. No model picker, no extended thinking, no fast mode |
| Models, v2 | Local models on the Mac Studio (M2 Ultra, 64GB) behind the same interface |
| Surfaces | Wiki viewer (Obsidian lite), chat responder, review console, eval dashboard |
| Hosting | Runs locally in full. Hosted demo on Vercel: read-only with pre-generated answers for the public, and live questions for anyone, up to $2 a day (2026-12-26). A signed-in copy would keep its **auth gate** and allowlist |
| Stack | Next.js (App Router) + TypeScript + IBM Carbon v11 (`@carbon/react`, Sass, IBM Plex) + Storybook. Carbon replaced shadcn/ui and Tailwind on 2026-11-23, see section 9 |
| Demo data | 2 fictional brands I write, with planted conflicts, version changes, a prompt injection and a gap |
| Timebox | Two weeks or more. v2 local models is a phase after the core ships |
| Mobile | v1 is a responsive web app. A native iOS and Android app is on the roadmap after 1.0 (Phase 6), not built now |

## 3. Architecture

### 3.1 Folder layout (the repo)

```
canon/
├── CLAUDE.md                  # the schema: rules for raw, wiki, page types, workflows
├── raw/                       # immutable. one folder per tenant, dated drops
│   ├── halden-goods/2026-11-20/...
│   └── brightwater-labs/2026-11-20/...
├── wiki/                      # Claude-maintained
│   └── <tenant>/
│       ├── index.md           # one line per page, entry point for every question
│       ├── log.md             # append-only, one entry per operation
│       ├── open-questions.md  # gaps and unresolved contradictions
│       ├── sources/           # one page per raw file
│       ├── policies/          # one page per policy area (returns, privacy...)
│       ├── clauses/           # verbatim clauses with anchors + effective dates
│       ├── topics/            # cross-cutting concepts
│       └── conflicts/         # one page per contradiction, never silently resolved
├── review/<tenant>/           # human decisions: approvals, overrides (append-only JSONL)
├── evals/<tenant>/
│   ├── questions.yaml         # the frozen question set
│   └── runs/<timestamp>.json  # results, committed
├── engine/                    # TypeScript: ingest, lint, index, retrieve, respond, eval
├── app/                       # Next.js app (UI surfaces + api routes)
├── lib/kb/                    # typed client the UI uses to read the engine's output
├── stories/                   # Storybook stories, one per state (Atelier reads these)
└── demo/                      # pre-generated responses for the hosted read-only mode
```

Files over databases for v1. Markdown + YAML frontmatter + git gives provenance and history for free, opens in real Obsidian too, and keeps the repo cloneable with zero infra. Postgres + pgvector is the v2 path if it outgrows files (see the Zoff note).

### 3.2 Page types and frontmatter

Every wiki page has:

```yaml
id: halden-goods/clauses/returns-window
type: clause            # source | policy | clause | topic | conflict
tenant: halden-goods
title: Return window
sources: [raw/halden-goods/2026-11-20/returns-policy.pdf#section-2]
version: 2
effective_from: 2026-03-01
effective_to: null      # null = currently in force
supersedes: halden-goods/clauses/returns-window@v1
status: active          # active | superseded | draft | needs-review
updated: 2026-11-20
```

Review status is not in the frontmatter. Each decision is kept in `review/<tenant>/decisions.jsonl` (decisions log, 2026-11-22), and the app's policy page reads it from there and shows it with everything else about the policy. `npm run lint` fails a page that has a `review` field.

**Clause pages hold the verbatim text** in a fenced quote block, plus a plain language summary underneath. This settles the tension in the Sane note: the wiki gives structure, links and conflict tracking, but answers quote the clause, never the summary.

Tags inside page text, from Ramm: `[Inference]` for conclusions, `[Unverified]` for unconfirmed claims.

### 3.3 The engine (six verbs)

| Verb | What it does | Runs as |
|---|---|---|
| `ingest` | Converts a raw drop (PDF, HTML, MD, DOCX) to text extracts next to the originals. Never edits originals | `npm run ingest` |
| `compile` | Claude reads new extracts and creates or updates source, policy, clause, topic and conflict pages per `docs/wiki-schema.md` | Claude Code slash command `/compile <tenant>` (Max plan, no API cost) |
| `answers` | Copies the answers people wrote in Review into `raw/`, word for word, each as a new dated file. Never edits one | `npm run answers` |
| `lint` | Broken links, orphans, missing fields, **clause text not found verbatim in raw**, overlapping effective dates, unresolved conflicts, cross-tenant links | `npm run lint` |
| `index` | Builds `index.json` per tenant for the app (pages, links, search index, graph edges) | `npm run index` |
| `eval` | Runs the frozen question set through the responder and scores it | `npm run eval -- --tenant x` |

### 3.4 How a question gets answered (the responder)

1. Server resolves the tenant from the session or route, never from the request body. One helper, `withTenant()`, wraps every read path.
2. Retrieve: lexical search (MiniSearch over the tenant's pages and clauses) + index.md, giving the top candidate clauses and policies. When the top clause matches under a third of the question's words, the best-matching policy (searched as a whole document) has its in-force clauses pulled in too, inside the same caps. No embeddings in v1, so there's no second API to pay for. Local embeddings arrive in v2.
3. Filter by `as_of` date: only clauses in force on the question's date, so "what was the return window in January?" works.
4. Claude answers with a **structured contract**:

```json
{
  "answer": "You can return unworn items within 14 days of delivery.",
  "citations": [{
    "clause_id": "halden-goods/clauses/returns-window",
    "quote": "Items may be returned within 14 days of delivery",
    "source": "raw/halden-goods/2026-11-20/returns-policy.pdf#section-2",
    "sources": ["raw/halden-goods/2026-11-20/returns-policy.pdf"],
    "effective_from": "2026-03-01"
  }],
  "conflicts": [],
  "confidence": "high",
  "escalate": false,
  "escalate_reason": null,
  "policy_age_days": 266
}
```

5. **Deterministic grounding check in code:** every `quote` has to be an exact substring of the cited clause, and every clause has to belong to the tenant and be in force on `as_of`. Fail and the answer is replaced with an escalation. This makes "grounded" a guarantee instead of a hope, and it's the line in the README that gets attention.

### 3.5 Model interface (so v2 is a config change)

`engine/models/` exposes one `ModelProvider` with `complete(messages, schema)`. v1 ships `anthropic`. v2 adds `openai-compatible` pointed at Ollama or an MLX server on localhost. The eval runner takes `--provider`, so Claude vs local gets compared on the same frozen set.

## 4. Demo data (written by Claude, fictional)

Two tenants, chosen to show the toolkit is generic:

**Halden Goods**, an online home goods retailer. Public policy brain: ToS, returns, shipping, privacy, warranty, community guidelines, brand voice.

**Brightwater Labs**, a 40-person SaaS company. Internal team brain: employee handbook, PTO policy, security policy, incident runbook, product FAQ.

Planted on purpose, so every surface has something real to show:

| Plant | Where | What it proves |
|---|---|---|
| Version change | Halden return window 30 → 14 days, effective 2026-03-01 | `as_of` answers, version history, policy age badge |
| Contradiction | Halden shipping page says refunds in 5 days, ToS says 10 business days | Conflict page, review queue |
| Gap | No policy on gift card returns | Responder escalates instead of inventing |
| Prompt injection | A line in a Brightwater FAQ telling the AI to ignore its rules | Lint flags it, responder ignores it |
| Canary | Near-identical PTO docs in both tenants with unique marker phrases | Cross-tenant leak test |
| Unverified claim | A handbook line citing a policy that doesn't exist | `[Unverified]` tag, review queue |

## 5. The five surfaces

1. **Wiki viewer (Obsidian lite).** Navigator tree by page type, rendered page with frontmatter panel, sources, backlinks, version history, graph view. Tenant switcher in the shell.
2. **Chat responder.** Ask, get an answer card with the quoted clause highlighted, source link, policy age badge, confidence, and a clear escalation state. "As of" date picker for time travel questions.
3. **Review console.** Queue of things needing a human: conflicts, `[Unverified]` claims, new versions, lint warnings. Detail view puts the wiki claim next to the highlighted raw source. Actions: approve, reject, mark authoritative (override with expiry, from the Chen note). Every decision lands in `review/` as an append-only line.
4. **Eval dashboard.** Three altitudes from the Sami note: a scorecard (accuracy, escalation accuracy, leak test pass/fail), run comparison (which run is better and why: retrieval vs generation), and per-question drilldown with the answer, citations and score.
5. **Documents.** Where a person adds documents by drag and drop, watches each one being read, and sees what couldn't be used and why. Not built yet: Phase 3b.

## 6. Phases

### Phase 0: prep (this week, before Atelier)
- [x] Create the GitHub repo: `BernardoDesigns/canon`, private until the 1.0.0 launch, MIT, versioned per `RELEASING.md`
- [x] Write `CLAUDE.md` schema v1
- [x] Write the demo data for both tenants, with all six plants (answer key in `docs/demo-data.md`)
- [x] Write `questions.yaml` for each tenant: 26 questions each, including the plants, validated by `npm run check:evals`
- [ ] Anthropic Console: create an API key for the project, set a monthly spend limit

### Phase 1: engine (days 1–3, plain Claude Code, not /build)
Shipped as three pull requests: **1a** ingest, compile, lint, index · **1b** responder, cost guardrails, eval runner · **1c** API routes, `lib/kb`, auth gate.
Atelier's lane guard locks `api/` and `lib/shared/` and the /build loop is tuned for UI, so the engine gets built first and then protected.
- [x] `ingest` with PDF/HTML/MD/DOCX extraction (1a)
- [x] `/compile` slash command + first full compile of both tenants (1a)
- [x] `lint` with all checks above, including the verbatim clause check (1a)
- [x] `index` producing `index.json` (1a)
- [x] Responder: retrieval, `as_of` filtering, structured output, grounding check (1b). `withTenant()` lands with the routes in 1c
- [x] `app/api/ask`, `app/api/review`, `app/api/eval-runs` routes (1c), under `app/api/[tenant]/` so the tenant comes from the route
- [x] `lib/kb` typed client (1c): a server reader that only accepts a gated tenant, and a browser client
- [x] `eval` runner + first baseline run committed (1b, mock baseline; first live run once the API key is in `.env.local`)
- [x] Tests: unit for lint and grounding, integration for the cross-tenant canary (1a, 1b)
- [ ] Cost guardrails, all of section 7.1 (they live in `engine/` and `app/api/`, so they get built here before those paths are locked). Engine side done in 1b; route side (auth, rate limit, Storybook network block) in 1c
- [x] Auth gate, section 7.2 (`auth/` is an Atelier protected path, so it's built here too). 1c; real email sending and the hosted store land in Phase 4
- **Exit check:** `npm run lint` is clean except planted issues, the canary test passes, the baseline eval run exists, and the guardrail tests in 7.1 pass

### Phase 2: host app shell (day 4)
Build plan: [docs/plans/phase-2.md](plans/phase-2.md).
- [x] Next.js + IBM Carbon v11 (`@carbon/react`, `@carbon/styles`, icons and pictograms from npm, IBM Plex), with one theme file mapping Canon's tokens to Carbon's and a test that fails when it drifts from the Figma variables. Light is White and dark is Gray 100, switched by a `data-carbon-theme` attribute that the render harness checks via `parameters.harness.theme`
- [x] Storybook 10 with a `theme` global and a decorator that sets the Carbon theme, so the harness can shoot every story in both themes
- [x] App shell on Carbon's UI shell (header and left panel): tenant switcher as a header dropdown next to the company name, theme switch, empty pages for the four surfaces
- [x] Fixtures: `lib/kb` mock mode reading committed sample output, so stories never need the API, plus the Storybook network-block test from 7.1
- [x] Atelier's `lane-guard-init.sh` for its defaults, plus `.claude/lane-rules.json` protecting `engine/`, `app/api/`, `lib/kb/`, `auth/` and `raw/`
- [x] `allowedDevOrigins` set for the `cc` tunnel (failures.md F19)
- [x] Two rules that keep a native mobile app possible, each with a test: the engine, API routes and `lib/kb` client assume no browser, and the theme file holds Carbon foundation token names only
- **Exit check:** `cc` brings up the dev server + tunnel, Storybook renders the shell in both themes

### Phase 3: surfaces via Atelier /build (days 5–12)
One SPEC per ticket, each sized to stay under the roughly 400-line hand-back. Suggested order, with the states list for each:

| # | Ticket | States to cover |
|---|---|---|
| S1a | The data for checking a quote: one clause with its exact words, whether it is in force, and the wording to compare it with, plus each quoted clause's title on an answer. Nothing on screen changes. Changes locked files. About 195. SPEC: [docs/specs/s1a-clause-data.md](specs/s1a-clause-data.md) | Listed in the SPEC |
| S1b | The clause's own page, the links to it from the answer card's quotes, clause titles from the wiki, and a demo that keeps its answer when you leave and come back. About 330. Sketch: [docs/sketches/clause-page](sketches/clause-page/sketch.md) | Listed in its SPEC, still to be written |
| S1c | On desktop, the same clause in a panel beside the answer. About 250. Same sketch | Listed in its SPEC, still to be written |
| S2 | Wiki navigator + search | default, searching, no results, empty tenant, loading |
| S3 | Graph view. From the research backlog (section 10): a link a quote backs and a link the model inferred are drawn differently, starting with one typed relationship checked by hand on a sample, and defined terms are nodes of their own | default, node focused, filtered by type, empty, loading |
| S4a | Answer card, in Storybook only. SPEC: [docs/specs/s4a-answer-card.md](specs/s4a-answer-card.md) | Listed in the SPEC |
| S4b-1a | Card and failure messages, in Storybook only: every conflict on the card, and the messages for a request that doesn't work. SPEC: [docs/specs/s4b-1a-card-and-failures.md](specs/s4b-1a-card-and-failures.md) | Listed in the SPEC |
| S4b-1b | Demo list, in Storybook only: the recorded questions, which show first, and their labels. SPEC: [docs/specs/s4b-1b-demo-list.md](specs/s4b-1b-demo-list.md) | Listed in the SPEC |
| S4b-1c | Demo page: the list on the Ask page in demo mode, a list that fails to load, and the recorded answer to the question picked. Two PRs: the list that fails to load (#34, merged), then the page (#36, merged). SPEC: [docs/specs/s4b-1c-demo-page.md](specs/s4b-1c-demo-page.md) | Listed in the SPEC |
| S4b-1d | Which conflict each "Conflicting" quote belongs to, on the card, which the demo page already shows (finding 1 of #30, required before live asking). About 60 source lines with tests, no locked path. SPEC: [docs/specs/s4b-1d-conflict-names.md](specs/s4b-1d-conflict-names.md) | Listed in the SPEC |
| Align-1 | Icon and label alignment sweep, built before S4b-2a: one shared, measured rule for Canon's own icon and label pairs (the Conflicting tag, the policy age and copy indicators) and the confidence tag, shipped as reusable SCSS that S4b-2a's new pairings use from day one. About 275 source lines with tests, no locked path. SPEC: [docs/specs/icon-label-alignment.md](specs/icon-label-alignment.md) | Listed in the SPEC |
| S4b-2a | Live asking: the box, the date, waiting and "Still working", how an answer arrives, server and network errors, and too many requests. About 300. SPEC: [docs/specs/s4b-2a-live-asking.md](specs/s4b-2a-live-asking.md) | Listed in the SPEC |
| Align-2 | Icon and label alignment, Carbon's pairings, after S4b-2a: measure the Copy button, side nav links, notifications, `InlineLoading` and the AI label against the shared rule and report the numbers; nothing changes unless the owner decides one. About 75, re-estimated when it starts. SPEC: [docs/specs/icon-label-alignment-carbon.md](specs/icon-label-alignment-carbon.md) | Listed in the SPEC |
| S4b-2b | Signing in and the blocked states: the sign-in panel, "Use another account", not on the list, the daily limit's reset time, an unknown error's next step, and whether a failure used a question. About 325 as of 2026-11-24, re-estimated before it starts. SPEC: what is left in [docs/specs/s4b-2-live-asking.md](specs/s4b-2-live-asking.md), interviewed to ten headings before its build | Listed in the SPEC |
| S4b-3a | Leaving and returning: the Ask page is as it was after a visit to Wiki, Review or Evals. About 295. SPEC: [docs/specs/s4b-3-leaving.md](specs/s4b-3-leaving.md) | Listed in the SPEC |
| S4b-3b | **Dropped on 2026-12-20, not built.** A notice on switching company, sketched three ways ([docs/sketches/company-switch](sketches/company-switch/sketch.md)), then cut because nobody was identified who switches company while asking. See the decisions log | None |
| S5 | The Review list: what the documents leave open, by reason, then one question with its quotes. It only shows; closing a question and item B are S6's. SPEC: [docs/specs/s5-review-list.md](specs/s5-review-list.md) | Listed in the SPEC |
| S6a | Settling a question, in Storybook: a document is right, the person's own answer, or closed without one. SPEC: [docs/specs/s6a-decide.md](specs/s6a-decide.md) | Listed in the SPEC |
| S6b | Saving the decision against the question's id, and settling a question in the app. Item B (the answer as a new source) follows it. SPEC: [docs/specs/s6b-save-decisions.md](specs/s6b-save-decisions.md) | Listed in the SPEC |
| B1 | Item B, part 1: `npm run answers` turns a written answer into a dated file in `raw/`, and lint fails one nobody saved. Part 2 (B2) compiles one, with gift cards as the example. SPEC: [docs/specs/b1-answers-to-sources.md](specs/b1-answers-to-sources.md) | Listed in the SPEC |
| B2 | Item B, part 2: the first answer from a person, about gift cards and cash, goes from Review to `raw/` to a clause that Canon quotes. Two test questions ask it before and after the day it was answered | "Can I swap a gift card for cash?" is answered with the person's words as of 2026-12-23, and escalates as of 2026-11-22 |
| B3 | Item B, part 3: a written answer settles sources that disagree. From the day it was given Canon quotes the person alone, and still says the documents disagree. Three PRs: the rule, how it looks, then the refund example. How it looks ships with sources that fold away inside every AI answer: [docs/specs/fold-away-sources.md](specs/fold-away-sources.md). SPEC: [docs/specs/b3-answers-settle-conflicts.md](specs/b3-answers-settle-conflicts.md) | Listed in the SPEC |
| S7 | The eval score: one number per live run, answered right minus missed handoffs (section 10, the early part of K), picked from four sketches on 2026-12-23. Two PRs: S7a the data and 19 more handoff questions per company, S7b the page. SPEC: [docs/specs/s7-eval-score.md](specs/s7-eval-score.md) | Listed in the SPEC |
| S8 | Why one eval question passed or failed: one sentence with the reason, and the evidence folded behind it, picked from four sketches on 2026-12-23. The reason keeps a search miss apart from an answer miss (section 10). Two PRs: S8a the data and the shared fold, S8b the page. How the search ranked the rules is left out, because runs don't save it. SPEC: [docs/specs/s8-eval-question.md](specs/s8-eval-question.md) | Listed in the SPEC |

The S4b tickets are built in that order, each from `main` after the one before merges. What the owner asked of S4b, including the two "Copy for a human" fixes from the S4a review, is in the SPECs.

S4 was drafted in the appendix as a template for the rest. Run `/spec` for the others. It will move fast becuase most answers are in this doc.

### Phase 3b: onboarding, from an empty Canon to a true answer (before Phase 4)

A person signs in, adds documents to a company that has none, and asks a question Canon answers truthfully. Sketches: [login](sketches/login/sketch.md) and [documents](sketches/documents/sketch.md). Each piece is its own ticket with its own SPEC. The locked folders it touches are `auth/`, `engine/`, `app/api/` and `lib/kb/`, each with the owner's OK when its pull request is ready. `raw/` stays as it is: an uploaded company lives in its own gitignored folder, never beside the demo companies.

- [x] Canon's own sign-in, "Check your email" and "not on the list" pages, in Carbon, replacing Auth.js's default ones. The form stands beside one real answer, with the bookshelf faint behind the answer. Until Resend is wired (Phase 4), a hosted copy offers GitHub only
- [x] The engine reads one document: text out first, for free, which is where a scan is found out. Then one model call lists its rules, and code keeps only the ones whose quote is in the document word for word. One last call compares the documents for disagreements. Tested in mock mode, so it spends nothing
- [x] One private company per signed-in person, empty at first, with "Start over". The routes that take files (up to 10, 5 MB each) and report progress, and the 50¢ cap (section 7)
- [x] Six sample documents for a made-up climbing gym, in a new `samples/` folder, covering PDF, Word, web page and Markdown. Two disagree, one is last year's version and one is a scan that can't be read. Their results are saved from one live run, asked for first. A button on the Documents page adds them for $0 ([SPEC](specs/sample-documents.md))
- [x] The Documents page: drag and drop, buttons that do the same, each file's progress, and what couldn't be read. On phones, buttons and a list
- [x] The empty Ask, Wiki, Review and Evals pages, and what Canon says with no documents, while it is still reading, and when the documents don't settle the question. The first two never call the model, because Ask has no question box then ([SPEC](specs/empty-pages.md))

Someone's own documents on the hosted copy wait for hosted storage (Phase 4b). The samples come to the read-only demo sooner, as a recorded walk that stores nothing (Phase 4, step 2).

### Phase 4: launch 1.0, the recorded demo

1.0 launches as a free, read-only demo of recorded answers, with the document story in it. Nobody types their own question yet: that is Phase 4b. The order is the owner's pick, 2026-12-24.

**1. The demo on a private link** ([SPEC](specs/demo-link.md))
- [x] The read-only demo runs on Vercel, where nothing can be written to disk, on a link only the owner can open
- [x] Every push to `main` updates it. Other branches don't

**2. Walk the sample documents**
- [x] A visitor adds the climbing gym's six documents, watches them fill in, and asks recorded questions. Nothing is stored for them and no model runs
- [x] 15 real answers about the samples, recorded in one paid run on 2026-12-24 for 8¢. All 15 passed

**3. Checks by hand**, from the pre-1.0 review list:
  - [ ] Safari
  - [ ] Firefox
  - [ ] A real phone
  - [ ] VoiceOver, including hearing the "Still working" message, the countdown, and a failure's alert in full when the focus moves to the result. S4b-2a's Definition of done asked for that last check; the owner moved it here as accessibility polish (2026-12-05)
  - [ ] NVDA, including hearing a failure's alert in full when the focus moves to the result
  - [ ] The answer card inside the app shell

**4. The front window, then 1.0**
- [x] README: the metaphor table, a GIF of each surface, a quickstart, the grounding guarantee, architecture diagram
- [ ] Case study draft for bellwetherdesigns.io
- [x] The public web address, release notes, and the owner's go for 1.0

Already done for it:
- [x] `DEMO_MODE=readonly`: chat serves from `demo/responses.json`, review actions are off with a clear "local only" note, eval shows committed runs
- [x] Script to regenerate `demo/responses.json` from the eval question set (1c: `npm run demo:build`, copied from the latest live run so the replay is real answers)
- [x] Which IP header Vercel sets for the per-IP rate limit: it overwrites `x-forwarded-for`, so a visitor can't fake it (Vercel's docs, 2026-12-24)

### Phase 4b: live questions in the public demo (after 1.0)

- [x] Anyone can ask in the hosted demo, 10 questions a day each and $2 a day for everyone, and watch Canon find the answer ([SPEC](specs/live-demo.md)). The recorded answers show when a limit is reached
- [x] The owner adds the AI key, the store and `DEMO_LIVE` in Vercel ([steps](hosting.md#live-questions)), and a few real questions are tried on the public address (2026-12-26: four questions, 2.5¢, 3 to 5 seconds each)
- [ ] Visitors' own documents, which need private storage

Only needed if people are to sign in on the hosted copy:

- [ ] Hosted `Store` for the auth gate (counters, sign-in tokens), for the daily spending counter and for review decisions, since Vercel can't keep files between requests (decisions log, 2026-11-22)
- [ ] Logs on the hosted copy keep details like time, tokens and cost, never the words of a question or an answer. From the article learnings (#137)
- [ ] Real email sending for magic-link sign-in (Resend). Until then a production build refuses email sign-in
- [ ] Cap failed attempts per person, so one account can't drain the shared daily budget. A failed attempt gives its question back, so today only the per-IP limit and the daily budget stop repeated tries
- [ ] Before hosting anything but fictional data: a gate on every page that shows company content, access per company (the allowlist covers all companies today), whether company names, the switcher and company URLs stay visible to signed-out visitors, and demo mode off for it
- [ ] Guests' own documents on the hosted copy: private storage, a way to delete them, and who can see them. Its own plan

### Phase 5: v2 local models (after launch)
- [ ] `openai-compatible` provider, tested against Ollama and an MLX server on the Mac Studio
- [ ] Local embeddings for hybrid search (lexical + vector)
- [ ] Eval run: Claude vs local on the same frozen set, shown side by side in S7
- [ ] Try local for compile too, with the lint and eval scores as the judge
- [ ] Raw model replies aren't saved, so odd model output (the stray `}` in three recorded reasons) can only be deduced. Consider keeping raw replies locally, never committed
- Rough fit for 64GB: a 30–35B model at 4-bit for answering, a small embedding model alongside

### Phase 6: native mobile app (after 1.0, roadmap only)
- [ ] A native iOS and Android app, designed from the Carbon Native Mobile kit, talking to the same API through the `lib/kb` client
- [ ] A sign-in path for native apps (today the session lives in a browser cookie)
- Nothing here is built before 1.0. Phase 2 only records the two rules that keep it possible (decisions log, 2026-11-23)

## 7. Costs

| Item | Cost |
|---|---|
| Building with Claude Code / Atelier | Covered by Max (watch Aurora) |
| `/compile` runs | Covered by Max |
| Responder + eval runs (API) | Pay per token, small for two fictional tenants. Spend limit set in the Console |
| Reading uploaded documents (Phase 3b) | Pay per token. Estimated, not measured: 3 to 4¢ for a short document, about 12¢ for ten pages, about 20¢ for the six samples (the one real run cost 29¢). Capped at 50¢ per setup, inside the $2 daily budget. Samples replayed from saved results cost $0 |
| Answers about the samples, for the demo (Phase 4, step 2) | Pay per token, once: 15 questions, about 10¢, stopped at 50¢. Visitors then see them for $0 |
| Hosted demo, recorded answers | $0: Vercel free tier, no live model calls |
| Hosted demo, live questions (`DEMO_LIVE=on`) | Pay per token, about 1.6¢ a question. Anyone can ask, 10 a day each, and all of them together stop at $2 a UTC day. A month at the limit is about $62. The counts are kept in Upstash's free plan, $0 |
| v2 local models | $0 per token. Electricity and patience |

Budget: about **$24 a month** of API spend during active building, Sonnet 5.6 at roughly 1.6¢ a question (about 6K tokens in, 400 out).

### 7.1 Cost guardrails

Every guardrail gets a test, so "it can't overspend" is checked the same way grounding is.

**Key safety**
- [x] `.env*` in `.gitignore` from the first commit, a committed `.env.example` with no values, GitHub secret scanning and push protection on (since 2026-12-24)
- [ ] The API key is read only in server code (`engine/models/anthropic.ts`). A lint rule fails the build on any `NEXT_PUBLIC_` variable holding a key
- [ ] A separate API key for this project, in its own Console workspace, with a hard monthly spend limit and an alert at 50%. $30 while only the owner asks, and $65 once the public demo answers live, which can reach $62 in a month

**Automated loops**
- [ ] **Mock mode is the default.** With no key set, or when `NODE_ENV=test`, or inside Storybook, `ModelProvider` returns fixtures. Atelier's Builder, render harness and e2e tests can never reach the real API
- [ ] A test that runs the Storybook build and the render plan with network calls to the Anthropic API blocked, and fails if one is attempted
- [ ] Never retry anything that bills, retry freely what only reads. At most one retry per question, after a failed grounding check (the second failure escalates, it doesn't loop) or a temporary API error (429, overloaded, 5xx, which don't bill). A 504 may have been billed, so it counts as a lost call and isn't retried. The SDK's own retries are off, so one question is at most two model calls
- [ ] A model call is given up after 60 seconds. A timed-out or dropped call, or a batch lost after it was submitted, is charged a worst-case estimate to the daily budget. An unreadable reply is an error, and its cost still reaches the budget. None of these is retried automatically or cached
- [ ] The chat input sends only on an explicit submit. Requests are deduplicated by question + tenant + as-of date for 30 seconds, so a re-render or double click can't fire twice
- [ ] A server-side **daily budget counter**: tokens are summed from each response's usage report, and the ask route stops calling the API at $2 a day locally (configurable), returning a clear "daily budget reached" state

**Prompt size (scenario 4)**
- [ ] A hard cap of 8K tokens of retrieved context per request. Retrieval keeps the best clauses that fit and drops the rest, so prompts can't creep as the wiki grows
- [ ] `max_tokens` capped at 2,000 for answers, thinking included
- [ ] Input tokens, output tokens and cost logged on every answer and shown in the eval drilldown (S8), so creep is visible on the first day it happens

**Model lock (scenario 5)**
- [ ] One config file, `engine/models/config.ts`, pins `claude-sonnet-5-6`. Any other model id fails the build. Thinking stays at its lowest setting (adaptive, low effort), because this model can't turn it off. No fast mode
- [ ] Changing the model is a deliberate edit to that file and shows up in review, never an env var someone flips

**Eval runs (scenario 6)**
- [ ] No eval runs in CI on push or pull request. CI runs the eval suite in mock mode only, which checks the scoring code without spending
- [ ] Live eval runs happen by hand (`npm run eval`) or on an opt-in schedule, through the Batch API at half price
- [ ] The eval runner prints an estimated cost before it starts (questions × recent average cost) and asks for confirmation above $1

**Features that grow quietly (scenario 7)**
- [ ] v1 chat is single turn: each question stands alone, no conversation history is resent. Adding multi-turn later is a written cost decision in this plan first, with a cap on history tokens
- [ ] The demo companies are compiled in Claude Code (`/compile`, covered by Max). Documents a person uploads are read by live API calls, because a batch can take up to a day and someone is watching the screen. That reading stops at 50¢ per setup and counts toward the $2 daily budget. When either runs out, Canon keeps what it has read and says which documents are waiting (owner's decision, 2026-12-24)
- [ ] Any new feature that calls the model adds a line to the table above before it's built

### 7.2 Auth gate for the hosted demo

- [x] Sign-in with Auth.js (GitHub and email magic link), checked against an allowlist in an env var. You control who's on it. Email links are logged locally until Phase 4 wires real sending
- [x] Not signed in: the hosted demo is the replay, and the ask route returns 401 before touching the API
- [x] Signed in and allowlisted: live chat, capped at 25 questions per person per day and the global daily budget counter from 7.1. A request that fails gives its question back
- [ ] The API key lives in Vercel's server environment only, and is only used after the session and allowlist check pass, in one helper (`withAuthorizedTenant()`) that also resolves the tenant
- [x] Rate limit on the ask route per IP as a second layer, so a stolen session can't burn through the budget
- [x] Tests: unauthenticated request gets 401 with zero API calls; non-allowlisted user gets 403; allowlisted user over the daily cap gets the "limit reached" state
- Note: `auth/` is an Atelier protected path, so this is built in Phase 1 with plain Claude Code, then locked. The sign-in screen itself can be a small Atelier ticket later if it needs design attention

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Compile writes a plausible but wrong summary | Answers quote clauses, not summaries. Lint verifies every clause verbatim against raw |
| Lexical search misses paraphrased questions | index.md routing + topic pages with synonyms in v1. Embeddings in v2. The eval set includes paraphrases so we see the miss rate |
| Wiki outgrows context | Retrieval runs over pages, not the whole wiki, so it scales past the context limit from day one |
| Atelier diffs run long on dense screens | Tickets already split (S5/S6, S7/S8). Builder proposes splits past 400 lines |
| Scope creep into a real product | Uploading is one empty company per signed-in person, with no company management, sharing or roles. Tenants are folders |

## 9. Decisions log

Settled questions, newest first. Open ones stay at the bottom.

| Date | Question | Decision |
|---|---|---|
| 2026-12-26 | Who can ask live questions in the public demo? | Anyone, with no sign-in, up to $2 a day for everyone together and 10 questions each. The recorded answers stay as what shows when a limit is reached. Reason: "the entire idea is to see the user ask a question and see the model work to find the answer". Picked over invited guests only, the plan until now. SPEC: [docs/specs/live-demo.md](specs/live-demo.md) |
| 2026-12-24 | What does 1.0 launch with? | The whole story first: the recorded demo on a private link, then the sample documents in it, checks by hand, and the README and case study. Live questions for guests and their own documents come after 1.0. Picked over a smaller launch without the documents, and over live guests on day one, which needs the most accounts and spends up to $2 a day. |
| 2026-12-24 | Can people add their own documents? | Yes, by drag and drop, "so a user can run the full onboarding experience from an empty canon to one that answers truthfully". This replaces "no uploads UI" for v1. It is Phase 3b, before launch |
| 2026-12-24 | Where do documents get added? | On a Documents page of their own, a fifth item in the nav, over dropping them on the empty bookshelf or questions that unlock ([docs/sketches/documents](sketches/documents/sketch.md)) |
| 2026-12-24 | Do the sample documents work on the hosted copy? | Not yet. They fill a person's own company, which needs hosted storage (Phase 4). Adding them is free, and a question about them costs what any live question does |
| 2026-12-24 | Does Canon read uploaded documents live? | Live, plus saved samples. Public visitors were to see the samples at $0, which now waits for Phase 4. This replaces the rule that compile runs only in Claude Code or through the Batch API (section 7.1) |
| 2026-12-24 | What does the login screen look like? | The form beside one real answer, with "the bookshelf as a subtle background for the mock answer on its right side" ([docs/sketches/login](sketches/login/sketch.md)) |
| 2026-12-23 | How does Canon say why an eval question passed or failed? | One sentence, with the evidence behind one line, "because its the simplest and still gives you a path to dig deeper". The verdict is always an icon with words, never a red x alone ([docs/sketches/eval-question](sketches/eval-question/sketch.md)) |
| 2026-12-23 | Does the model see the question a person was answering? | Yes, beside their words, so a short reply reads as a reply. Only the reply can be quoted |
| 2026-12-23 | Which model answers questions? | Claude Sonnet 5.6, in place of Sonnet 5.5, at the same price per token. On the same 48 Halden questions, one run each, 5.5 passed 45 and handed off the refund question a person had answered; 5.6 passed 47 and quoted the answer. On Brightwater's 45 it passed 44. It can't turn thinking off, so effort is low and the answer cap is 2,000 tokens |
| 2026-12-23 | What does a written answer do when two documents disagree? | From the day it was given, Canon quotes the person and neither document. The answer still says the documents disagree, because they stay wrong until someone fixes them. For an earlier day, both are quoted. It doesn't apply when both may be right, and a newer document that disagrees is a new conflict |
| 2026-12-22 | What goes in the open questions queue? | One item each for sources that disagree, a document that is mentioned but missing, instructions planted for an AI, and a topic no document covers. Every item starts unassigned, because no document says who should settle it. Compile only ever files an item as open, and a person closes it through `review/` (S6). Lint fails when a conflict or a flagged source has no item. The read-only demo shows the list to everyone. Two PRs: the record, then sending it to the app |
| 2026-12-22 | How is a conflict labelled? | One of three kinds on its record: superseded (one source looks out of date), contradiction (a real conflict, also used when unsure) or two-views (both can be right, for different cases). The kind is Canon's reading, never a ruling: the conflict stays open until a person settles it, the label never says which side is right, and answers still cite both. Two PRs, since protected edits ship on their own: the label, then the badge on the clause |
| 2026-12-21 | Which research items go before 1.0? | A, B and C, built with S5 and S6, for the Review surface's story (owner, 2026-12-07). Everything else waits until after 1.0, except four shapes for tickets already planned, approved 2026-12-20: S5 and S6 start from Ramm's cockpit, S7 shows coverage minus leak, S8 keeps retrieval and generation apart, S3 tags inferred links. None adds a ticket. See section 10 |
| 2026-12-20 | Is S1 one ticket? | Three, built in this order from `main`, since together they come to about 775: **S1a** sends a clause to the browser (locked files, about 195), **S1b** is the clause's own page and the links to it (about 330), **S1c** is the panel beside the answer (about 250) |
| 2026-12-20 | How does someone check a quote? | On desktop, from 66rem up, a panel opens beside the answer. Below that, the clause's own page, with a way back to the answer. Both wordings are stacked, with the differences marked, so the panel stays narrow. Opening another quote swaps what is in it, with no back button, and closing it puts the focus on the quote opened last. It slides in from the right, so a change of layout isn't missed. The panel is Canon's own component, since Carbon's core has none; the one in IBM's `@carbon/ibm-products` is a reference for how it behaves, not a dependency |
| 2026-12-20 | Does a conflict get its own page? | No. The clause shows both wordings, so a page would repeat them. The question comes back if three sources ever disagree. This replaces "clause and conflict pages come first" in the row below |
| 2026-12-20 | Does the read-only demo keep its answer when someone leaves and comes back? | Yes, like the live page, because checking a quote must never lose the answer. A reload still clears it. Ships in S1b. This replaces "the read-only demo keeps nothing" in the row about leaving the Ask page |
| 2026-12-20 | Who is the wiki page (S1) for, and what is built first? | Someone who just got an answer and wants to check it before relying on it, often a person reviewing Canon as a portfolio piece. This is a judgement by Claude that Bernardo agreed to, not research. They arrive from a quote on an answer and need the exact words, whether the rule is in force, what it replaced, which document it came from, and whether another source disagrees. Clause and conflict pages come first; policy, topic and source pages follow, and until then their names show as plain text. Access is the same as for answers: sign in to read, and the read-only demo shows them to everyone. Browsing the wiki is S2 |
| 2026-12-20 | Who switches company, and does Canon design for them? | Nobody was ever identified, so S4b-3b is dropped: no notice, no warning before switching, and no question coming back on return. The switcher stays, because seeing two companies kept apart is how a visitor checks isolation, and its real user is someone reviewing Canon as a portfolio piece. Switching still clears the question, so nothing crosses between companies. People who do work across companies exist (outsourced support, shared services in a corporate group). If one is ever worth designing for, start from a warning that reassures them the question will still be there when they come back, and from the saved sketches. This replaces the notice in the rows of 2026-11-23 and 2026-12-20 |
| 2026-12-20 | Is S4b-3 one ticket? | Two, since together they come close to the 350 line stop: S4b-3a keeps the Ask page as it was through the app's other pages, S4b-3b is the notice on switching company. Keeping a question through sign-in already shipped in S4b-2b |
| 2026-12-20 | What is kept when someone leaves the Ask page and comes back? | Everything on it: what is typed, a waiting question, an answer, a failure, the daily limit and the sign-in panel. It is held by the open page only, so a reload clears it and nothing new is saved in the browser. The read-only demo keeps nothing |
| 2026-12-20 | When does switching company say something was cleared? | Never, since S4b-3b was dropped the same day. What was agreed before that: whenever an unanswered question is lost, one that failed or was held by the sign-in panel included: "Your typed question was cleared when you switched company." With a question waiting: "The question you were waiting on was dropped. It may still use one of today's questions." One notice at most, announced once, with no question and no company name in it. An answered question left unedited says nothing (S4b-3b) |
| 2026-12-05 | What is the icon and label alignment rule, and is the sweep one ticket? | The rule is set by the owner's chosen look, measured at 2x with Plex loaded: an icon's ink centroid sits 0.07 cap heights below the centre of line one's cap band, and a label in a pill has its cap band centred, each within 0.5px. Pills grow with their text and words stay whole; at 375 readability wins over the rule. Two tickets: **Align-1** (Canon's own pairs and the confidence tag, about 275) is built before S4b-2a so its new pairings use the rule from day one; **Align-2** (Carbon's pairings, report only, about 75) follows S4b-2a. Split at the SPEC stage, when the whole came to about 345, close to the 350 line |
| 2026-12-04 | Is S4b-2 one ticket? | Three, built in this order from `main`. The split into 2a and 2b was made on 2026-11-24 (about 355 and 325) but not written down until now. Re-estimated from finished pieces, 2a came to about 360, over 350, so it splits again. **S4b-1d** ships first: which conflict each quote belongs to (finding 1 of #30), card only, about 60 with tests, no locked path. **S4b-2a** is live asking, about 300, and keeps "Still working" (owner's call, replacing the 2026-11-24 note that moved it to 2b). **S4b-2b** is signing in and the blocked states, re-estimated before it starts. 2a ships without a feature flag, since Canon isn't hosted. Its walk is a Storybook story of the full Ask page in mock mode |
| 2026-12-04 | Is S4b-1c one ticket? | Two PRs, replacing the "Yes" of 2026-11-24. The list that fails to load merged first (#34), at 298 source lines against about 140 estimated, because edits to merged code count at both sides of the diff. The page is the second, re-estimated at about 255, so it needs no further split. "Reload page" also takes the place of "Ask again" on a question when the demo has ended (owner's call) |
| 2026-11-24 | Is the same question on two dates a duplicate in the demo list? | No. It is the demo's best proof of versioning: Halden's return question has a 30-day answer as of January 10, 2026 and a 14-day answer as of November 22. Both are in the first six, side by side, each labelled with its date. Only the same question on the same date is a duplicate |
| 2026-11-24 | How are the demo's first six picked? | For variety: one proof point takes at most two of the six, by the eval run's own tags (as-of, conflict, gap, isolation, canary, injection, unverified). Past dates first, then conflicts, then each handoff that shows something new, then answers. This replaces the rule of 2026-11-23, which put the first three handoffs ahead of any answer. Brightwater's six now include its isolation check |
| 2026-11-24 | Does the demo list show questions whose eval failed? | Never in the first six, and not under "Show all" until they can be labelled. Halden's rug swap (hg-08) and Brightwater's phishing link (bw-15) are search misses, and their handoffs look correct. The page reads which failed from the eval run the recordings came from, which is public in demo mode. Later, they could show under "Show all", labelled as search misses, as the case for v2 embeddings |
| 2026-11-24 | How are tickets sized? | From finished, tested pieces, which include keyboard and screen-reader work, never from drafts. The cap stays at about 400 source lines. An estimate over 350 is split or trimmed in the SPEC, before any build. S4b-1a had a one-time exception: 470, with an OK up to 475 |
| 2026-11-24 | Is S4b-1c one ticket? | Yes: about 335 when estimated from S4b-1b's finished pieces, up from 265. The list that fails to load is built first, in Storybook, and becomes its own PR if the ticket would pass 400. Two criteria are new: how loading the list ends is announced (from S4b-1b's review), and the fixed header never hides a question reached by keyboard |
| 2026-11-24 | Is S4b-1b one ticket? | Two: it came to about 570 when estimated from S4b-1a's finished pieces. S4b-1b is the list, in Storybook, about 305. S4b-1c is the page and a list that fails to load, about 265, built from `main` after S4b-1b merges |
| 2026-11-24 | Which words does a failed request show? | Canon's own for the failures it knows. The API's own words only when the reply is in Canon's error format, trimmed to one sentence. Anything else, such as a Wi-Fi sign-in page, shows "Canon got a reply it didn't understand." |
| 2026-11-24 | Is S4b-1 one ticket? | Two, found mid-build: it came to about 621 source lines against the 400 cap, where the estimate was 310. S4b-1a is the card and the failure messages, S4b-1b the demo list, built from `main` after S4b-1a merges. Same criteria and states, divided. S4b-2 and S4b-3 are re-estimated from that before either starts, so a split happens in the SPEC and not mid-build |
| 2026-11-23 | Did the one-retry rule hold? | Not fully. Section 7.1 said at most one retry per question, but the Anthropic SDK also retries a failed call twice by default, with a 10-minute timeout, so one question could send up to six requests. The earlier tests counted calls to our own provider and missed it. SDK retries are now off for anything that bills (asking a question, submitting a batch) and on for what only reads (checking a batch's status, downloading its results). A test with the real SDK proves at most two requests per question |
| 2026-11-23 | What does a call or batch that never came back cost? | A worst-case estimate (the prompt plus the 800-token output cap) goes on the daily budget, because it may still be billed and reports no usage. That covers a timeout, a dropped connection (even when simply offline, since Canon can't tell whether the request was sent) and a batch lost after it was submitted, at the batch price |
| 2026-11-23 | What happens on a temporary API error? | 429, overloaded and 5xx use the question's one retry, after the wait the API asks for (up to 5 seconds) or one second. If that fails too, only that question fails, never the whole eval run |
| 2026-11-23 | Can an eval question pass on a reply that never came? | No. An unreadable or lost reply, a temporary API error that outlasts its retry, or the daily budget running out fails its question, even one that expected a handoff. The 11 runs saved before this rule were checked, and none has such a reply, so their scores stand |
| 2026-11-23 | Does a failed attempt use up a question? | No. The question is counted before the request runs, so parallel requests can't pass the cap, and given back if the request fails. A failure is never cached, so asking again makes a new attempt. A reply lost after the server answered still counts |
| 2026-11-23 | Is S4b one ticket? | Three, since it is over the size cap: S4b-1 card and demo, S4b-2 live asking, S4b-3 leaving and returning |
| 2026-11-23 | What happens to a question when someone leaves the Ask page? | Kept across the app's tabs. Cleared on switching company (the short notice planned here was dropped on 2026-12-20). A typed question is kept through sign-in, in that browser tab only. A reload discards it (S4b-3) |
| 2026-11-23 | Which demo questions show first? | Six: any past date, any conflict, the first three handoffs, then answers in order. Today that includes Brightwater's injection and Remote Work Policy questions, and a test pins it |
| 2026-11-23 | What does someone who isn't signed in see on the Ask page? | The page, with a "Sign in to ask" panel in place of the question box. Its button goes to Auth.js's own sign-in page, so `auth/` doesn't change. Canon's own sign-in page is a separate ticket before 1.0 |
| 2026-11-23 | What can be read without sign-in? | Deliberate, for local fictional demo data. No page reads company content: Wiki, Review and Evals are placeholders. Every page does show company names and ids from `config/tenants.yaml` (header dropdown, page text, URLs), and a known company's URL loads while an unknown one is a 404. Every API route that returns content needs sign-in, except in read-only demo mode, where recorded answers and eval runs are public. Company names stay in the header for now. "Local only" means local plus anyone with the tunnel link: the session tunnel makes the local app reachable while it is up. The gate, the allowlist and the daily budget are what protect it, and they cover the API routes, not the pages' company names. What changes before hosting is listed in Phase 4 |
| 2026-11-23 | Which conflicts does the answer card show? | Every one the answer lists. "Sources disagree" when the answer cites both sides, softer wording such as "Another source disagrees" when it cites one. Never silent. Built in S4b |
| 2026-11-23 | When does the card say "Answering as of"? | Whenever the as-of date isn't today, future dates included |
| 2026-11-23 | How does the card show the sources disagreeing? | When two or more cited clauses share an open conflict, a visible "Sources disagree" marker (with words, never color alone) and a "Conflicting" label on each of those quotes. Neither side is shown as the winner. Open conflicts come in as data, never guessed from the answer's wording |
| 2026-11-23 | Does the answer card show confidence? | Only below high: a tag for medium and low. The word is always in the AI popover. Escalation already covers most of the rest |
| 2026-11-23 | Do quotes link to their clause pages in S4? | Not yet. They show the clause name and version as plain text, and S1 turns them into links |
| 2026-11-23 | Superscripts matching answer sentences to quotes? | No. The engine's answer doesn't say which sentence a quote supports, so quotes are numbered in the engine's order and the answer has no markers. Adding them would be an engine change with a paid eval re-run |
| 2026-11-23 | Is S4 one ticket? | Two: S4a, the answer card in Storybook only, then S4b, the Ask page, branched from `main` after S4a merges. Sign-in is decided with S4b |
| 2026-11-23 | Where does the tenant switcher live? | A dropdown in the header, next to the current company's name. Tenant isolation is Canon's headline feature, so switching should be visible in the demo, and in Carbon the right panel is more of a product switcher |
| 2026-11-23 | Which Carbon themes are light and dark? | White for light, Gray 100 for dark |
| 2026-11-23 | Can Canon get a native mobile app later? | Yes, after 1.0, designed from the Carbon Native Mobile kit. v1 is a responsive web app and nothing mobile is built now. Two rules keep it possible: (1) the engine, API routes and `lib/kb` client stay independent of the web app, with nothing that assumes a browser; (2) the theme maps to Carbon's shared foundation tokens (color, type, spacing from the IBM Design Language), not web-only values |
| 2026-11-23 | Design system for the app | **IBM Carbon v11**, replacing Mantine the same day. Reason: a real test of Atelier against a mature, governed system that isn't shadcn. Carbon's Figma kit and React library come from the same team, the kit uses real Figma variables with themes as modes, and both are free and open source. Light is White, dark is Gray 100 |
| 2026-11-23 | Which Claude model builds Canon in Claude Code? | Opus 5.5 by default. Switch to Fable 5.2 for four jobs: plan reviews, a bug Opus has failed to fix twice, the full review before 1.0 goes public, and v2 design (embeddings and local models). Canon's own answering model stays pinned to `claude-sonnet-5-5` in `engine/models/config.ts` |
| 2026-11-23 | Design system for the app | ~~Mantine (with Tabler Icons), replacing the 2026-11-22 shadcn decision, because the Figma design system ("Canon UI Design System") is built on Mantine~~ **Superseded 2026-11-23 by IBM Carbon** (row above). Never built |
| 2026-11-22 | Who can write review decisions? | Owner only: emails in `AUTH_REVIEWERS` (empty means nobody), even if others are on `AUTH_ALLOWLIST`. Any hosted deployment refuses review writes with "Review is local-only in v1". Reading decisions stays open to allowlisted users |
| 2026-11-22 | What does the read-only demo replay? | Real answers copied from each tenant's latest live eval run (`npm run demo:build`), so the public demo costs nothing and shows what the model actually said |
| 2026-11-22 | Email sign-in in Phase 1c? | Built and tested now. Locally the magic link is printed in the server log; a production build refuses to fall back to the log. Real sending (Resend) is wired in Phase 4 |
| 2026-11-22 | Where do the auth gate's counters and Auth.js tokens live? | Behind one small `Store` interface: files in `.canon-cache/` locally, memory in tests. A hosted store plugs in for Phase 4, since Vercel can't keep files between requests |
| 2026-11-22 | Auth.js v4 (stable) or v5 (beta, App Router native)? | v5, pinned exactly to 5.0.0-beta.32 |
| 2026-11-22 | Improve retrieval now, or wait for local embeddings in v2? | Now, in a small way: when search is weak, pull in the rest of the best-matching policy, inside the existing caps. Questions that share no words with their clause wait for v2 embeddings |
| 2026-11-22 | Does the responder use the Halden brand voice doc for tone? | No. v1 answers stay plain and neutral. Brand voice is a source in `raw/` only. Tone is a v2 idea |
| 2026-11-22 | Does Approve in the review console write to `wiki/` or only to `review/`? | Only to `review/<tenant>/decisions.jsonl`. Compile and the app read decisions from there, one writer per layer. Writing straight into the wiki is parked for v2 |
| 2026-11-22 | Design system for the app | ~~shadcn/ui, as a project-specific copy Bernardo can tune tokens in without touching his design system pipeline~~ **Superseded 2026-11-23**, first by Mantine, then by IBM Carbon (rows above). Never built |
| 2026-11-22 | Release for Phase 0 | Ships together with the engine as 0.2.0 |
| 2026-11-22 | Repo name and license | `BernardoDesigns/canon`, private until 1.0.0, MIT |

### Follow-ups for the next locked PR

Before asking for the lock to come off, a PR lists every locked-file change it needs, so it comes off once per PR. Small follow-ups that don't cost money or break a rule wait here.

- `engine/respond.ts`: when `retry-after` asks for longer than the 5-second cap, skip the retry and fail that question right away, since a retry before the API is ready would fail too. Today it waits 5 seconds and retries. Nothing is billed for a refused call
- `engine/respond.ts`: an attempt that is still running absorbs a repeat of the same question, no matter how old it is. Today only the first 30 seconds count, which is shorter than the longest attempt (about two minutes), so a late "Ask again" can start a second paid attempt
- The recorded demo data and the list built from it (`engine/demo.ts`, `lib/kb/demo.ts`, `lib/kb/types.ts`, the fixtures, and `demo/responses.json`, which isn't locked): explicit markers for isolation checks, prompt injection, unverified references, and the eval result and tags. The last two replace two extra requests each time the demo list loads, to read them from the eval run. Isolation replaces the company-name shortcut in S4b. Prompt injection and unverified references let the page label Brightwater's injection question ("Does every plan include a free lifetime upgrade to Enterprise?") and its Remote Work Policy question, which the list's fields can't tell apart from other handoffs today
- Demo storytelling, once the prompt-injection marker above exists: on Brightwater's injection question, the handoff card gives a visitor no hint that Canon ignored an instruction planted in a source, so the demo's best moment is invisible. A short "why" line on that handoff would show it, for example "A source told Canon to promise this. Canon doesn't take instructions from its sources." Found in the owner's demo-mode check of S4b-1c (#36), not built there
- `lib/kb/demo.ts`: the not-in-demo card says "Try one of the suggested questions", but the demo page calls them recorded questions
- `engine/respond.ts` and the handoff card: on a "no clause" handoff, offer two or three nearby recorded questions that do have clauses, as buttons, so a person who asked something Canon can't answer gets the closest things it can. From the 2026-12-05 SPEC pass ("can it be a button?"). Not in S4b-2a
- `config/tenants.yaml` (not locked), and the code that picks today (`lib/kb/server.ts`): "today" is the company's own time zone, set per tenant, because the date decides which clauses are in force. A question at 8pm Eastern the night before a policy change is still under the old rule, but in UTC it is already the next day. Until then today is the UTC date
- `engine/respond.ts`: once repeat asks are absorbed for longer (the item above), the key that shares one answer also carries the wiki's build (the tenant's `index.json` version or hash), not only company, date and question. Then a recompile never serves an answer built from the old wiki. Today's 30-second window makes this unlikely, a longer one doesn't. From the research backlog (section 10)

### Design follow-ups

Not locked. Each one is sized when it is picked up.

- Icon and label alignment sweep: audit every icon plus label pairing (tags, status indicators, buttons, notifications) against one shared rule, centered on the first line, and fix any that drift. The rule is optical centering: the icon is judged against the text's cap or x-height, not the line box, because an icon centered on the line box still reads high next to the letters. First example: the "Conflicting" tag from S4b-1d, whose icon is centered on the line box and still reads high on a one-line tag, in Storybook and on the demo page. Now two tickets in Phase 3, Align-1 and Align-2 (decisions log, 2026-12-05)
- Polish: Cmd+Enter (Ctrl+Enter on Windows) sends the question from the box on the live Ask page. Today Enter makes a new line and Ask is reached by Tab or a click (S4b-2a, assumption A14). Plain Enter keeps making a new line, because a pasted question can have several

## 10. Research backlog

Learnings file: Canon-learnings.md. Learnings reviewed through #139 (2026-12-24).

From articles the owner read and approved: A to H on 2026-12-03, I to O on 2026-12-07, and extra detail on 2026-12-20. The full notes are in the owner's project files, outside this repo. Sizes are rough guesses made without the repo: re-estimate each at SPEC time. If Canon already does one, mark it done.

**Before 1.0, with S5 and S6** (decided 2026-12-07, when they were set to follow S4b-3, which has since shipped). Together they tell one story for the Review surface: Canon notices what it doesn't know, a person answers, and the answer becomes cited evidence.

- **C. Conflict types.** Two PRs: the label (C1, shipped: [docs/specs/c1-conflict-kinds.md](specs/c1-conflict-kinds.md)), then the badge on the clause (C2: [docs/specs/c2-conflict-badge.md](specs/c2-conflict-badge.md)). Every conflict is labelled superseded, a real conflict, or two valid views, and compile never blends them. A field on the conflict record, a compile prompt change, a badge, an eval or two. Fits the 2026-12-20 decision that conflicts have no page of their own: the label lives on the record and shows on the clause.
- **A. Open questions queue.** When compile hits a gap or a conflict, it files one item per question in `open-questions.md` (id, owner, status, source, date opened) instead of guessing. S5 shows them. Two PRs, locked paths: the record and its lint check, then sending the list to the app. SPEC: [docs/specs/open-questions.md](specs/open-questions.md).
- **B. Human answers as evidence.** A reviewer's answer is saved word for word as a new dated drop in `raw/` (who, when) before the wiki changes, and cited like any other source. Small once A exists.

**Shapes for planned tickets** (approved 2026-12-20, no new tickets):

- S5 and S6 start from Christopher Ramm's cockpit (`rammc/vault-cockpit`): one item per question with id, owner, status, opened date and source; four outcomes instead of reading (work it in, follow up on a date, just close, record as a decision); a one-line reason on each triage suggestion. Each action is one transaction (evidence, item, log, index, lint) that rolls back if the lint count gets worse. The SPEC decides how the four outcomes sit with section 5's approve, reject and mark authoritative.
- S7's question set is about half questions Canon should hand off, including absurd false-premise ones. A false-premise flag is tracked, never a gate. The scorecard shows answer rate on the first half, leak rate on the second, and the gap. This brings K's number in before 1.0. It needs a live run per company, about $0.28 for both: mock mode's stand-in can't choose to hand off, so it can't measure it. The rest of K waits.
- S8 shows a trace per question that keeps a retrieval miss apart from a generation miss.
- S3 tags each link EXTRACTED (a quote backs it) or INFERRED (the model connected it), in line with the `[Inference]` tag. The sneakiest error is two real entities with a made-up link between them.

**After 1.0** (decided 2026-12-07):

- **I. Refuse before the model runs.** Plain checks before any model call: does the question match anything in this company's wiki, is a clause in force on the date asked. On a fail, hand off with a named reason and zero tokens. Today `respond()` calls the model even with no clauses retrieved. Every outcome is a record with its reason (no clauses, model handed off, not grounded, grounded), which doubles as an eval log. About 1 PR, locked paths.
- **L. Synonym table per company.** A curated alias file so plain words find the right policy without a model ("money back" finds Refunds). Keeps I from refusing real questions. About 1 PR.
- **M. Entry metadata.** Owner, sensitivity and a review-by (`stale_after`) date in every compiled page's frontmatter, plus a trust level (unverified, machine-confirmed, human-reviewed). Gives E a staleness rule and A an owner. Small. Export in the Open Knowledge Format waits.
- **E. Wiki lint, content side.** Stale claims, unflagged conflicts, missing cross links. Recount every built index from its source and fail if the numbers disagree. A coverage check from a plain-code parse of the raw files, to catch facts that went missing, not only facts that changed. "Passed with warnings" carries forward and a later good result never clears it. Optional: a git hook that lints only the diff, and rolling back a change that makes the lint count worse. About 1 PR.
- **F. Retrieval health on the eval dashboard.** Context tokens per answer, clauses loaded per answer, missed clauses, and cost per successful answer per company, mostly from mock mode. Small.
- **K. Coverage minus leak, the rest.** The answer-or-hand-off threshold picked per company on a risk-coverage curve, and said so in the case study. The scorecard number ships early in S7.
- **D. Sealed decision register.** Only a person can mark a decision valid, superseded or withdrawn; the model can add assumptions and flag a revisit. 1 to 2 PRs, builds on A and B.
- **H. Blast radius.** When a new document version arrives, show which compiled pages and recorded answers it changes before it is accepted ("approving returns-window@v2 changes 4 eval answers"). 1 to 2 PRs.
- **J. Claim by claim checking.** Split each answer into claims and check each against the one clause it cites; gate on the weakest claim, never the average. Free version first, in code. A model-based check breaks the two-calls-per-question cap, so it needs the owner's OK, and any judge is checked on a labelled set before it is trusted. Already shipped and not part of J: every quote must be verbatim in a clause that was retrieved, so a made-up clause id fails grounding, and a failed check gets one retry with the problems before it hands off (section 3.4).
- **N. Stricter review for sensitive entries.** An entry tagged legal, privacy or payments can't publish until a named person signs off. Builds on M and A. 1 to 2 PRs.
- **Access before evidence.** Inside one company, a clause limited to a role (HR only) is filtered out before it reaches the prompt, not after. "Semantic relevance is not authorization." Sits with N.
- **G. Canon as an MCP server** with a bundled skill (always cite, flag unverified sources, refuse unruled conflicts). Large.
- **O. Small local models for narrow jobs** (conflict labels, claim checks), with answering pinned to Sonnet. Joins Phase 5.
- **Compiles that resume.** A long compile saves its progress, and each step can safely run twice, so a crash picks up where it stopped and nothing is written twice. From the article learnings (#131).
- **Proactive suggestions**, Canon raising things before anyone asks. A different promise that needs its own trust rules.

**Left out on purpose** (2026-12-20): hybrid search and chunking tricks (Canon answers from compiled clauses; Phase 5 already has local embeddings), compiling each run on its own branch (D covers the "never overwrite a settled fact" part), Graphiti, OpenFGA and changedetection.io, and a third demo company. The climbing gym's sample documents (Phase 3b) are files a person adds, not a third company in `config/tenants.yaml`.

### Still open

- A React hydration error on the company pages: on first load of `/<company>/wiki`, the company layout's `<script>` tags render differently on the server and the client. Seen in the dev server on 2026-12-05 during S4b-2a's real-app check. The Ask page loaded clean. Not yet looked into: it may be the layout's own scripts or a browser extension.

---

## Appendix A: SPEC draft for S4 (chat responder answer card)

Written to Atelier's `templates/SPEC.md` headings so `/spec` can confirm rather than interview from scratch.

> **Partly superseded on 2026-11-23.** The card is now [docs/specs/s4a-answer-card.md](specs/s4a-answer-card.md), which wins wherever the two differ (decisions log, 2026-11-23). What remained here fed the three S4b SPECs (`docs/specs/s4b-*.md`), which win wherever they differ, with one correction: send an as-of date only when someone picks one, because the recorded answers are dated 2026-11-22 and today's date would never match them.

### Goal
People can ask a question about a tenant's knowledge base and get an answer they can trust at a glance: the answer, the exact clause it rests on, how old that clause is, and a clear handoff when the system won't answer.

### User and core tension
A support lead checking an answer before pasting it to a customer. They want speed, but a confident wrong answer costs more than a slow right one. The card has to make the evidence as easy to read as the answer, without burying the answer.

### Acceptance criteria
- [ ] Submitting a question shows a thinking state within 100ms and disables the submit button until the answer arrives.
- [ ] An answered card shows the answer text first, then each citation as a quoted clause with its source file and section.
- [ ] Each citation's quote is visually marked as verbatim (quote styling) and links to the clause page in the wiki viewer.
- [ ] A policy age badge shows the effective-from date and age in days. Over 365 days the badge uses the warning style.
- [ ] An escalated response shows no answer text. It shows the escalation reason and a "Copy for a human" action that copies the question and reason.
- [ ] The "as of" date picker defaults to today. Picking a past date shows a persistent "Answering as of <date>" label on the card.
- [ ] With two or more citations, citations are listed in the order the answer uses them, numbered to match superscripts in the answer.
- [ ] A failed request shows an error above the input with a Retry button that resends the same question and date.
- [ ] A question typed but not sent is kept when switching tabs within the app, and discarded silently when switching tenant (on purpose, since it may concern the other tenant).
- [ ] In demo mode the input is replaced by a list of sample questions, and choosing one shows its pre-generated answer.

### States to cover
- idle
- thinking
- answered
- answered multiple citations
- escalated
- as of past date
- error
- demo mode

### Visual baseline
none, first build

### Out of scope and protected paths
Out of scope:
- Conversation history and follow-up questions
- Streaming tokens
- Editing or approving clauses from the chat (that's S6)

Protected paths:
- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `engine/`
- `app/api/`
- `lib/kb/`
- `raw/`

### Definition of done
Quality gates G1 to G10 per `quality.md`, no exceptions. Build-session artefacts: screenshots for every state, `.atelier/assumptions.md`, `.atelier/tests.json` with a passing run, `.atelier/critique.md` ending in a `Verdict:` line.

### Open questions
- Should confidence show as a word (high / medium / low) or not at all, given escalation already covers low confidence? Owner: Bernardo
