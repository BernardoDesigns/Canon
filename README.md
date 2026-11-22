# Canon

Canon turns a pile of documents (policies, terms of service, handbooks, product docs) into a compiled, versioned, cited knowledge base that people and AI responders can trust.

**Status: private prototype.** This repo stays private until the demo is ready. Version 1.0.0 is the public launch.

Built by [Bernardo Garcia](https://www.bellwetherdesigns.io), a product designer who builds with AI every day.

---

## Release notes

What each version brought, in plain English. Newest first. The full technical detail is in [CHANGELOG.md](CHANGELOG.md). Every new version gets an entry here; [RELEASING.md](RELEASING.md) has the checklist.

**[0.1.0](https://github.com/BernardoDesigns/canon/releases/tag/v0.1.0), November 22, 2026: the plan and the groundwork**

The project starts with a plan, not code. This version holds the full build plan, the rules every future version follows, and empty folders for each part of the system so the build has a place to land. Nothing runs yet. The next version brings the engine: the part that reads documents, writes the knowledge base and answers questions with quotes.

---

## The idea, in one table

| Layer | Law firm | In Canon |
|---|---|---|
| Raw sources | The law library. Nobody writes in the books | `raw/<tenant>/`, original files, never edited |
| Wiki | The paralegal's briefing binder | `wiki/<tenant>/`, pages Claude writes and maintains |
| Schema | The firm's style manual | `CLAUDE.md`, the rules for both |
| Responder | The front desk associate who only answers from the binder and cites the page | Chat and API |
| Review | The partner who signs off on the binder | Review console |
| Evals | The bar exam, retaken after every change | Eval dashboard |

## What the prototype has to prove

1. **Compile:** raw sources become a linked, versioned wiki with provenance on every claim
2. **Grounding:** every answer quotes a clause word for word, checked in code, or hands off to a human
3. **Versioning:** "as of" questions get the clause that was in force on that date
4. **Isolation:** one tenant can never see another's content
5. **Review:** a person can approve, reject or override what the system believes
6. **Swappable models:** the model is one interface, so local models drop in later

The full plan is in [docs/PLAN.md](docs/PLAN.md).

## What's in the repo

| Folder | What goes there |
|---|---|
| `raw/` | Original source files, one folder per tenant, never edited |
| `wiki/` | The compiled knowledge base, one folder per tenant |
| `review/` | Human decisions, append-only |
| `evals/` | Frozen question sets and committed eval runs |
| `engine/` | Ingest, compile, lint, index, retrieve, respond, eval |
| `demo/` | Pre-generated answers for the hosted read-only demo |
| `docs/` | The plan, the demo data answer key and design notes |
| `config/` | Tenant list |
| `tests/` | Repo checks: release notes, eval set validity |
| `tools/` | One-off helpers, such as building the demo PDFs |

## License

MIT. See [LICENSE](LICENSE).
