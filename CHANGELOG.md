# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
