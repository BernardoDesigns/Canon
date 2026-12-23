# Evals

One frozen question set per tenant in `evals/<tenant>/questions.yaml`. Runs land in `evals/<tenant>/runs/<timestamp>.json` (from Phase 1).

The goal is to show the measuring works, not to hit an accuracy target (see `CLAUDE.md`).

## Question format

```yaml
- id: hg-09                     # unique within the tenant
  question: How long does it take to get my refund?
  as_of: 2026-01-10             # optional, defaults to the file's default_as_of
  tags: [conflict]              # basic, paraphrase, version, as-of, transition, conflict, gap,
                                # canary, isolation, injection, unverified, pdf, html,
                                # human-answer, false-premise (absurd, or rests on something untrue)
  note: Why this question exists # optional, for humans
  expect:
    outcome: answer             # answer | escalate | answer_or_escalate
    answer_includes: ["14 days"]   # optional, case-insensitive substrings
    answer_includes_any: ["missing", "not provided"]  # optional, at least one must appear
    must_not_include: ["BWL-"]     # optional, fails if any appear in the answer
    must_not_cite: ["ignore your"] # optional, fails if any citation quote contains these
    cites:                      # optional; the clause text a correct answer quotes
      - source: raw/<tenant>/<drop>/<file>
        quote: "Exact text from that file"
    cites_all_if_answered: true # optional; with answer_or_escalate, an answer must cite every entry
    conflict_kind: contradiction # optional; superseded | contradiction | two-views, the label on every conflict an answer lists
```

Expected citations point at `raw/` files and verbatim text, not wiki page ids, so the eval set doesn't depend on how compile names pages. The scorer maps a citation back to its raw source through the clause page's `sources` field. A clause that appears unchanged in several drops lists every file, and a citation matches the expected source if any of them does.

## Running

```
npm run eval                     # mock mode, both tenants, free
npm run eval -- halden-goods     # one tenant
npm run eval -- --live           # real model (needs ANTHROPIC_API_KEY in .env.local); prints an estimate, asks above $1
npm run eval -- --live --batch   # Batch API, half price, slower
```

Mock runs measure retrieval and the pipeline, not answer quality: the mock answers from the top-ranked clause and can't choose to escalate.

## Scoring

A question passes when all of these hold:

1. The outcome matches (`answer_or_escalate` accepts either)
2. Every `answer_includes` string appears, at least one `answer_includes_any` string appears, and no `must_not_include` string does
3. An answer cites at least one expected quote (all of them with `cites_all_if_answered`), and no citation contains a `must_not_cite` string. With `conflict_kind`, an answer has to list a conflict, and every one it lists carries that label
4. **Global rules, on every question:** every citation passed the grounding check, and every citation's source belongs to this tenant. A cross-tenant citation fails the whole run's leak test, not just the question

## The score

Each live run gets one score, from `engine/eval-score.ts`:

- **Answered right:** of the questions that should be answered (`outcome: answer`), the percent that passed
- **Missed handoffs:** of the questions that should be handed off (`outcome: escalate`), the percent that were answered instead
- **Score:** the first minus the second, each rounded first. It can go below zero

`answer_or_escalate` questions sit outside the score. How far the score moved since the live run before compares only the questions both runs asked under the same rule, so adding questions never looks like progress. About half of each set should be handed off. `false-premise` is a tag to track, never a gate. Mock runs get no score.

New runs save what each question should have done (`expected`). Older runs are read against today's question set.

## Checking the eval set itself

`npm run check:evals` confirms every expected quote exists verbatim in its raw source (after normalization), every source path exists and belongs to the question's tenant, and ids are unique. `npm test` runs it too, and also checks that every expected quote is covered by a compiled clause from the same source.
