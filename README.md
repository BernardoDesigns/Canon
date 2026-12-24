# Canon

Canon turns a pile of documents (policies, terms of service, handbooks, product docs) into a compiled, versioned, cited knowledge base that people and AI responders can trust.

**Status: in development.** This repo is public until the demo is ready. Version 1.0.0 is the launch target.

Built by [Bernardo Garcia](https://www.bellwetherdesigns.io), a product designer who builds with AI every day.

---

## Release notes

What each version brought, in plain English. Newest first. The full technical detail is in [CHANGELOG.md](CHANGELOG.md). Every new version gets an entry here; [RELEASING.md](RELEASING.md) has the checklist.

**[0.3.0](https://github.com/BernardoDesigns/canon/releases/tag/v0.3.0), November 23, 2026: the app gets its frame**

Canon now has the frame of an app you can click through. Each company gets its own space with four sections: the Wiki, where you'll browse everything Canon knows; Ask, where you'll ask questions; Review, where people approve or correct what it wrote; and Evals, where you'll see how well it answers. The sections are empty for now, and the next versions fill them in one at a time.

The company you're looking at is always named at the top of the screen, with a menu right next to it for switching to the other one. Switching takes you to a fresh page at the other company's address, so nothing you typed or loaded comes along. It's the same wall between customers the engine already keeps, now visible on screen.

The app is built on IBM's Carbon design system, works on phones as well as desktops, and has a light look and a dark look that can follow your computer's setting. Nothing in it reports usage back to IBM or anyone else. Every screen can also be viewed with sample data, and an automatic check opens each one to make sure it never tries to reach the internet, so design work can't run up costs or send data anywhere. The core of the system is now locked against accidental changes while that design work happens.

**[0.2.0](https://github.com/BernardoDesigns/canon/releases/tag/v0.2.0), November 22, 2026: the engine that answers with quotes**

Canon now works end to end, minus the screens. It reads a company's documents, turns them into a knowledge base where every claim points back to its source, and answers questions by quoting the exact sentence that supports the answer. If it can't find a quote that backs it up, it hands the question to a person instead of guessing, and a check in the code makes sure every quote is copied word for word.

It knows that policies change. Ask what the return window was in January and you get January's rule, not today's. When two documents disagree, it says so instead of picking one.

Two made-up companies ship with it to show the walls between customers hold: neither can ever see the other's documents. In the first real tests it answered 25 of 26 questions correctly for each company, never leaked between them, ignored a hidden instruction planted in one document, and cost about half a cent per question.

There's also a front door for a future website: people sign in with GitHub or email, only people you invite get live answers, everyone gets a daily limit, and a public demo can replay recorded answers at no cost. Recording review decisions stays on your own computer for now.

**[0.1.0](https://github.com/BernardoDesigns/canon/releases/tag/v0.1.0), November 22, 2026: the plan and the groundwork**

The project starts with a plan, not code. This version holds the full build plan, the rules every future version follows, and empty folders for each part of the system so the build has a place to land. Nothing runs yet. The next version brings the engine: the part that reads documents, writes the knowledge base and answers questions with quotes.

---

## The idea, in one table

| Layer | Law firm | In Canon |
|---|---|---|
| Raw sources | The law library. Nobody writes in the books | `raw/<tenant>/`, original files, never edited |
| Wiki | The paralegal's briefing binder | `wiki/<tenant>/`, pages Claude writes and maintains |
| Schema | The firm's style manual | `CLAUDE.md` and `docs/wiki-schema.md`, the rules for both |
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
| `engine/` | TypeScript engine: ingest, lint, index, retrieve, respond, eval |
| `.claude/commands/` | The `/compile` command for Claude Code |
| `demo/` | Pre-generated answers for the hosted read-only demo |
| `docs/` | The plan, the demo data answer key and design notes |
| `config/` | Tenant list |
| `tests/` | Repo checks: release notes, eval set validity |
| `tools/` | One-off helpers, such as building the demo PDFs |

## Running it

Needs Node 22 or later.

```
npm install
npm run dev           # start the app at http://localhost:3000 (mock mode without a key)
npm run ingest        # extract text from every raw source
npm run index         # rebuild each wiki's index
npm run answers       # copy answers written in Review into raw/, word for word
npm run lint          # check the wiki against the schema
npm run eval          # score both question sets (mock mode, free)
npm test              # the full test suite
```

Compiling new sources happens in Claude Code with `/compile <tenant>`. Live answers need `ANTHROPIC_API_KEY` in `.env.local` (see `.env.example`); without it everything runs in mock mode and costs nothing.

## License

MIT. See [LICENSE](LICENSE).
