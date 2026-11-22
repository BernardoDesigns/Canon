# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Phase 0: the demo data, the wiki rules and the eval questions the engine will be built against.

### Added

- Wiki schema v1 in `CLAUDE.md`: tenant layout, page ids and `[[links]]`, frontmatter by page type (source, policy, clause, topic, conflict), clause pages as verbatim quote + summary, `[Inference]` and `[Unverified]` tags, and the compile, lint and query workflows.
- `config/tenants.yaml` with two fictional tenants: Halden Goods (public policy brain) and Brightwater Labs (internal team brain).
- Demo source documents in `raw/`: 9 Halden files across two dated drops (2026-01-15 and 2026-11-20) and 5 Brightwater files, in Markdown, HTML and PDF. All written for this repo.
- Six planted cases: a returns policy version change (30 to 14 days, with a transition rule), a refund timing contradiction (ToS vs shipping page), a gift card gap, a hidden prompt injection in the Brightwater FAQ, canary time off policies with tenant-specific reference codes, and an unverified reference to a Remote Work Policy that doesn't exist.
- `docs/demo-data.md`: the answer key for the plants.
- Eval question sets: 26 questions per tenant in `evals/<tenant>/questions.yaml`, covering basics, paraphrases, as-of dates, every plant, cross-tenant probes and out-of-scope gaps. Expected citations point at raw files and verbatim text. `evals/README.md` documents the format and scoring rules.
- `tests/evals/check.py`: verifies every expected quote exists verbatim in its raw source, every source belongs to the right tenant, and ids are unique (46 quotes verified).
- `tools/demo-data/make_pdfs.py`: builds the two demo PDFs and refuses to overwrite them, since `raw/` is immutable.

## [0.1.0] - 2026-11-22

The groundwork. No runnable code yet: the plan, the repo rules and the folder layout the engine and app will be built into.

### Added

- `docs/PLAN.md`: the execution plan. Goals, locked scope decisions, architecture (raw / wiki / schema layers, page types and frontmatter, the five engine verbs, the responder contract with its verbatim grounding check), demo data with six planted cases, the four app surfaces, phases 0 to 5, cost budget, cost guardrails (7.1), the hosted demo auth gate (7.2), risks and open questions. Appendix A drafts the S4 chat answer card SPEC to Atelier's template.
- `CLAUDE.md`: repo rules for agents. Layer rules, protected paths, cost and secret rules, and the versioning rules. The wiki schema itself lands with the engine in 0.2.0.
- `RELEASING.md` and `tests/release-notes/check.sh`, adapted from Atelier: every version gets a CHANGELOG entry and a plain-English README note, and the check fails when one is missing, the newest isn't first, or the notes contain an em dash.
- `README.md` with a `## Release notes` section.
- Empty `raw/`, `wiki/`, `review/`, `evals/`, `engine/` and `demo/` folders.
- `.gitignore` covering Node, Next.js, Storybook output and secrets; `.env.example` with no values.
- MIT license.

[0.1.0]: https://github.com/BernardoDesigns/canon/releases/tag/v0.1.0
