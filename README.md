# Canon

**Answers from your documents, with the exact words to prove it.**

Canon turns a pile of documents (policies, terms of service, handbooks, product docs) into a knowledge base that people and AI can answer from. Every answer quotes its source word for word. When the documents don't say, Canon hands the question to a person instead of guessing.

![Six documents from a made-up climbing gym are added to an empty company. Asked how much notice it takes to cancel, Canon searches 195 rules, reads eight of them at once and checks each one off. It then answers with five quotes, and shows that two of the documents disagree.](docs/readme/documents.gif)

<sub>From an empty company to a quoted answer. Canon reads the rules that could answer, then checks its quotes word for word. The documents disagree about the notice period, so it shows both.</sub>

**[Open the demo](https://canon-theta-peach.vercel.app).** No account needed. Type your own question and watch Canon find the answer, up to 10 a day. When the day's budget runs out, it shows recorded answers instead. To add your own documents, [run Canon yourself](#run-it).

**Status:** 1.0, a working prototype.

**Design:** the interface is built entirely on IBM's [Carbon Design System](https://carbondesignsystem.com/): its components, icons, colors, spacing and IBM Plex type.

Built by [Bernardo Garcia](https://www.bellwetherdesigns.io), a product designer who builds with AI every day.

---

## The idea: think of a law firm

A good law firm doesn't answer from memory. Someone keeps the books, someone keeps the binder, and the person at the front desk only says what the binder says. Canon has the same jobs.

| At the law firm | In Canon | Where it lives |
|---|---|---|
| The library. Nobody writes in the books | **Documents**, the original files, never edited | `raw/` |
| The paralegal's binder, with every rule and its page number | **Wiki**, one page per rule, with its quote, dates and versions | `wiki/` |
| The front desk, which only answers from the binder | **Ask**, answers with quotes, or a handoff to a person | `engine/`, `app/` |
| The partner, who settles what the books leave open | **Review**, decisions made by a person and kept forever | `review/` |
| The bar exam, retaken after every change | **Evals**, the same test questions, scored every time | `evals/` |
| The firm's style manual | **Schema**, the rules the binder is written by | [`docs/wiki-schema.md`](docs/wiki-schema.md) |

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/how-it-works-dark.svg">
  <img alt="When documents arrive, Claude compiles them into a wiki, and code checks that every quote is really in the document. Review settles what the documents leave open, and a person's answer becomes a new document. When someone asks, Canon finds the rules in force on that date, Claude writes an answer with quotes, and code checks the quotes again. The result is an answer with its quotes, or a handoff to a person. Evals send 94 test questions down the same path." src="docs/readme/how-it-works-light.svg">
</picture>

### What Canon guarantees about a quote

The model writes the answer, but it doesn't get to vouch for its own quotes. Plain code does that, twice:

1. **When a rule is saved:** its quote has to be in the original document, word for word.
2. **When a question is answered:** each quote has to be in the rule it cites, word for word. The rule has to belong to that company and be in force on the date asked about.

If a quote fails the second check, the model gets one more try. If that fails too, no answer is shown and the question goes to a person.

**What it doesn't guarantee:** the sentence around the quote is still written by a model, and it can still be wrong. That is why the quotes sit right under the answer, and why the evals exist.

## See each part

### Ask: the same question, on two dates

The return window went from 30 days to 14 on March 1, 2026. Canon answers with the rule that was in force on the day you ask about.

![The question "How many days do I have to return something?" gets 30 days as of January 10, 2026 and 14 days as of December 23, 2026, each with its quote.](docs/readme/ask.gif)

### Wiki: every rule, and what it used to say

Browse or search every rule. Each one has its exact words, the document it came from, and the earlier version with the changes marked.

![The Wiki opens the Returns policy, then the Return window rule, which shows the 14-day wording above the earlier 30-day wording.](docs/readme/wiki.gif)

### Review: what the documents don't settle

Two documents give two refund times. Canon never picks a winner. It puts both quotes side by side for a person to settle. That answer becomes a new document, and Canon quotes it from then on.

![Review opens the question of whether a refund takes 10 business days or 5 days, with both quotes side by side and the two values marked.](docs/readme/review.gif)

### Evals: one score, and why each question passed or failed

The score is the percent answered right, minus the percent of questions Canon answered when it should have asked a person. Every miss has a plain reason.

![Evals shows a score of 96, then the one question that failed, with the reason that Canon never found the rule that answers it.](docs/readme/evals.gif)

## How well it does

The latest live runs, on two made-up companies, with Claude Sonnet 5.6:

| | Halden Goods, an online shop | Brightwater Labs, a software company |
|---|---|---|
| Passed | 48 of 49 | 44 of 45 |
| Questions for a person that Canon answered anyway | 0 | 0 |
| Answers shown with a quote that isn't in its rule | 0 | 0 |
| Leaks from the other company | 0 | 0 |
| Cost of a question | about 0.4¢ | about 0.3¢ |

These are small sets of questions, written by the same project they test, and one run each. They show that the measuring works, not how Canon would do on your documents. Both misses are search misses: the question uses other words than the rule does. Every run is saved in [`evals/`](evals).

The documents have traps in them on purpose: a rule that changed, two sources that disagree, a gap, a hidden instruction to the AI, and near-identical policies at both companies. [The answer key](docs/demo-data.md) lists them all.

## Run it

You need [Node](https://nodejs.org) 22 or later.

**Look around, with recorded answers.** No account, no key, no cost.

```
git clone https://github.com/BernardoDesigns/canon.git
cd canon
npm install
DEMO_MODE=readonly npm run dev
```

Open http://localhost:3000. To start from nothing, pick "Your company" in the menu at the top and add the sample documents.

**Ask your own questions and add your own documents.** Create a file named `.env.local` in the `canon` folder:

```
AUTH_SECRET=any-long-random-text
AUTH_ALLOWLIST=you@example.com
AUTH_REVIEWERS=you@example.com
ANTHROPIC_API_KEY=
```

Run `npm run dev` and sign in with that email address. No email is sent. The sign-in link is printed in the terminal.

Without an API key, a stand-in replies in place of the model, so everything works and nothing costs money, but the answers are rough. With a key, answers are real, and Canon stops at $2 a day unless you change it. [`.env.example`](.env.example) explains every setting.

<details>
<summary><strong>Commands</strong></summary>

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm run ingest` | Get the text out of every original document |
| `/compile <company>`, in Claude Code | Write the wiki pages from that text |
| `npm run answers` | Copy answers written in Review into `raw/`, word for word |
| `npm run lint` | Check the wiki, quotes included |
| `npm run index` | Rebuild each wiki's index |
| `npm run eval` | Score the test questions. Uses the stand-in, for free, unless there is a key |
| `npm test` | Run the tests |
| `npm run storybook` | See every screen in every state |

</details>

<details>
<summary><strong>What's in the repo</strong></summary>

| Folder | What's there |
|---|---|
| `raw/` | Original documents, one folder per company, never edited |
| `wiki/` | The compiled knowledge base, one folder per company |
| `review/` | Decisions made by people. Lines are added, never changed |
| `evals/` | The test questions and every saved run |
| `engine/` | Reading, checking, searching, answering and scoring |
| `app/`, `components/`, `theme/` | The Next.js app, built on IBM's Carbon design system |
| `auth/` | Sign-in, the guest list and the daily limits |
| `lib/kb/` | The only way the app reads a company's content |
| `demo/`, `samples/` | Recorded answers, and the climbing gym's documents |
| `stories/`, `tests/` | Every screen's states, and the tests |
| `docs/` | The plan, the specs, the sketches and the decisions |

</details>

## What it set out to prove

Canon is a prototype of an architecture, not a product. These are the six things it had to show:

1. **Compile:** documents become a linked, versioned wiki, and every claim points to its source
2. **Grounding:** every quote is checked in code, or a person gets the question
3. **Versioning:** a question about a past date gets the rule from that date
4. **Isolation:** one company never sees another's content
5. **Review:** a person can settle what the documents leave open
6. **Swappable models:** the model sits behind one interface, so others can take its place. Only Claude is built so far

**Not in it yet:** live questions in the online demo, search that understands meaning and not only words, and local models. [The plan](docs/PLAN.md) has what comes next and [every decision so far](docs/PLAN.md#9-decisions-log), with the reasons.

## Release notes

What each version brought, in plain English. Newest first. The full technical detail is in [CHANGELOG.md](CHANGELOG.md). Every new version gets an entry here; [RELEASING.md](RELEASING.md) has the checklist.

**[1.0.0](https://github.com/BernardoDesigns/canon/releases/tag/v1.0.0), December 25, 2026: open to everyone**

Canon is now something you can open and try. The online demo needs no account. Start with an empty company, add six documents from a made-up climbing gym, and ask about them. Every answer quotes its document word for word, and when the documents don't say, Canon hands the question to a person.

The four empty sections from the last version are all filled in. Ask shows an answer on its own page, with its sources folded underneath and a clear line when they disagree. The Wiki lists every rule in plain words, with its exact quote and what it used to say. Review collects what the documents leave open, so a person can settle it, and Canon quotes that person from then on. Evals gives one score for how well Canon answers, and says in plain words why each question passed or failed.

You can also run your own copy, sign in, and add your own documents. Canon reads each one, shows what it found, and says why when it can't use a file. A spending limit stops it before a busy day gets expensive.

The whole interface is built on IBM's Carbon Design System, from the buttons and menus to the colors and the type.

In the latest tests, Canon passed 48 of 49 questions for one made-up company and 44 of 45 for the other. It never answered a question it should have handed to a person, and nothing leaked between the two companies. These are small tests on made-up documents, so take them as proof that the idea works, not as a promise about yours.

The online demo shows recorded answers. Asking it your own questions comes next.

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

## License

MIT. See [LICENSE](LICENSE).
