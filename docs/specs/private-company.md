# SPEC: A private company, filled with a person's own documents

Gaps: 7, 7 answered
- Gap 1: Does this SPEC build both pull requests? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: no, rules into pages have their own SPEC and come first | Bernardo, 2026-12-24 10:12
- Gap 2: What does a question get when there are documents but no rules? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: `no_documents` with words that say why, no model call, and not counted | Bernardo, 2026-12-24 10:12
- Gap 3: When a whole drop is far too large, are the files that fit still taken? Where is that line? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: nothing is taken past 50 MB. Under it, each file is judged alone | Bernardo, 2026-12-24 10:12
- Gap 4: What does the request to read again try? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: waiting and `failed` documents, and the comparison. Never a file problem or a reply already paid for | Bernardo, 2026-12-24 10:12
- Gap 5: May reading go past the day's $2? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: no, a document is sent only when its worst case fits in what is left of the day, counting those being read | Bernardo, 2026-12-24 10:12
- Gap 6: What does each document's status carry? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: its number of rules, older wordings, gone rules and rules left out, the documents it disagrees with, and its picture pages | Bernardo, 2026-12-24 10:12
- Gap 7: What are the new refusals called? | answer: "if you need anything approved you have my permission", said before the list was posted, and used for this pick: `documents_local_only`, `not_your_company` and `review_not_yet`, all 403 with one plain sentence each | Bernardo, 2026-12-24 10:12

Times are UTC. The owner gave that permission before a nap, after being told that open questions were coming. The full list was posted to them right after, with these picks, and they can change any of them.

Changed while building, by Claude: two documents are read at once and not three, because a third never fits in the 50¢ at its worst case. `not_your_company` was first called `demo_company`, a word the Ask page's own tests keep out of it. After the review: a file is opened in a process of its own with limits, the company stays busy until "Start over" is done, the day's spending is saved whole or not at all, and there are three pull requests, not two.

## Goal

Each person who signs in has one company of their own. It starts empty. They add documents, Canon reads and compares them, and from then on Ask, Wiki and Review work on it like on any other company. "Start over" empties it. This is the server side only: the Documents page (3b-5) draws it.

Core task: none, visual-only
Proof: `npx vitest run tests/engine/setup.test.ts tests/api/documents.test.ts` adds real files through the real route, with a stand-in for the model, and then asks a question
Form after an edit: none, nothing on screen changes
Focus when gone: none, nothing on screen changes
Button version: a person copies each rule into a wiki page by hand. Model needed for: finding the rules and the disagreements, already built in 3b-2. This ticket adds no new kind of model call. Turning rules into pages is `docs/specs/company-pages.md`

## User and core tension

User: someone new to Canon with a company that has no documents yet, who wants to see it answer truthfully
Arrives from: Ask, the page they land on after signing in, signed in

They want to drop in their documents and ask right away, and the documents may be private or cost real money to read. Where the two pull apart, privacy and the spending cap win over speed.

Promises:

- one that answers truthfully
  Check: `npx vitest run tests/api/documents.test.ts` | against: fake
  Kept when: "answers from an added document, quoting it word for word"
- never beside the demo companies
  Check: `npx vitest run tests/api/documents.test.ts` | against: fake
  Kept when: "two people never see each other's documents"

## Acceptance criteria

One company each

- [ ] The address is the same for everyone: `mine`. Whose company it is comes from the sign-in, never from the address or what was sent, so there is no address that opens someone else's.
- [ ] Its files live in `.canon-private/`, which git ignores, in one folder per person. The folder's name is made from the email with a one-way hash, so no email is in a path.
- [ ] Inside, it has the same layout as the demo companies, so the same code reads both. Nothing is written to `raw/`, `wiki/` or `review/`.
- [ ] Two people who ask the same question at the same moment each get an answer from their own documents.
- [ ] Signed out, not on the list, or in the read-only demo, `mine` answers as every other route does today. A demo visitor never reaches it.
- [ ] Documents can only be added to `mine`. Adding to a demo company is refused.
- [ ] On a hosted copy, adding a person's own documents is refused, with a reason the page can show, until hosted storage exists (Phase 4). The refusals are `documents_local_only` there and `not_your_company` for a demo company.

Adding documents

- [ ] A company holds up to 10 documents, 5 MB each. One drop can hold several. Files that fit are taken, and each one that doesn't is named with its reason: `too-big`, `too-many`, `unsupported` or `already-added` (the same content).
- [ ] A drop of more than 50 MB is stopped while it arrives, before it is all in memory. Nothing from it is taken.
- [ ] A file's name is shown as it was, and never used as a path. A file named like one of Canon's own answer files is still an ordinary document.
- [ ] A file built to take forever, or all of the memory, never stops the server or the other documents. Each is opened once, in a process of its own with a limit of 5 seconds and one on its memory, and past those it is `damaged`. Only a Markdown or web page file under 20 KB, too short to take long, skips that. The text is kept, so no file is opened twice.
- [ ] While documents are being read, adding more is refused as `busy`, and nothing is lost.

Reading and progress

- [ ] The reply to adding is a stream with one line for each change: a document is waiting, being read, read or not read (with its reason), then comparing, then ready.
- [ ] A document that was read says how many rules it gave, how many are older wordings or gone, how many were left out, which documents it disagrees with, and which pages are only pictures.
- [ ] The same picture can be asked for at any time, so a reload shows where things stand. Leaving the page doesn't stop the reading.
- [ ] Up to two documents are read at once, which is what fits in the 50¢ when replies are as long as they may be. One that can't be read never stops the others.
- [ ] If the server stops in the middle, documents that weren't finished show as waiting, and the day's spending can still be read. One request reads whatever is waiting or `failed`, and compares again if that failed. It never pays again for a document the model answered about, even when something else fails meanwhile, and never tries a file problem again. If it stops while comparing documents added later, they show as not compared, with `failed`, and not as ready with nothing to say.
- [ ] Documents added later are read on their own, then all are compared again.

Spending

- [ ] One setup spends at most 50¢, from an empty company until "Start over". A document is only sent when its worst case fits in what is left, counting those being read, and 6¢ is held back for comparing.
- [ ] The day's $2 is kept the same way: worst case first, counting those being read. When the 50¢ or the $2 runs out, what was read is kept and used, and the rest is `waiting` with which of the two ran out.
- [ ] All spending counts toward the one $2 a day, across every company.

Pages

- [ ] New pages replace the old ones all at once, after comparing. A question never sees half a company. If the new pages don't pass Canon's lint, the ones from before stay and the setup says it failed.

Asking

- [ ] With no documents, or while the first ones are being read, a question gets `no_documents` or `still_reading`. Documents that gave no rules get `no_documents` too, with words that say why. The model is never called and the question doesn't count toward the 25 a day.

Start over

- [ ] It deletes the person's files, pages and progress, and nothing else. The company is empty again, with a fresh 50¢. What was spent today still counts toward the $2. No answer from before comes back.
- [ ] If documents are being read, that reading is stopped, sends nothing more, not even a second try, and can't write anything back. The company is `busy` until it is empty.

- [ ] Saving a decision in `mine` is refused as `review_not_yet`, until 3b-6.
- [ ] The demo companies, their answers and their tests work exactly as before.

## States to cover

Nothing visible: the server keeps these states, and the Documents page draws them in a later ticket.

- empty
- waiting
- reading
- read
- not read, with each reason
- comparing
- ready
- ready, not compared
- partly read: the 50¢ ran out
- partly read: the day's $2 ran out
- stopped in the middle, then continued
- busy
- refused files beside accepted ones
- longest string
- missing optional fields
- one item
- many items
- pending
- failed
- low confidence | not applicable until 3b-5: nothing visible before the Documents page
- overridden | not applicable until 3b-6: decisions in a private company come with the Review page's piece
- out of scope
- answers with actions | not applicable until 3b-5: nothing visible before the Documents page

## Data to cover

- Longest realistic string: a file name of 255 characters
- Missing optional fields: a document with no date, and a file with no name before its ending
- Counts: 0 documents, 1, 10, and an 11th that is refused
- Fixture source: Halden's files in `raw/` and the small dated pair in `tests/engine/fixtures/`, copied into a throwaway folder
- Model replies are written for the tests. The six gym samples and the real model wait for the one paid run, asked for first

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: docs/sketches/documents/

## Out of scope and protected paths

3b-4, 3b-5 and 3b-6 are the later pieces of Phase 3b in the plan: the samples, the Documents page, and the empty pages.

Out of scope:

- Anything on screen, including a link to the private company (3b-5)
- Replaying the samples' saved results, which is how they will work on the hosted copy (3b-4)
- Deciding a question in a private company's Review (3b-6). Saving there is refused as `review_not_yet` until then
- Removing one document
- A paid run

`engine/`, `auth/`, `app/api/` and `lib/kb/` are locked, and this build must change them. The owner said "if you need anything approved you have my permission" on 2026-12-24 at 10:12 UTC. It is used for:

- `engine/setup-state.ts` (new): a person's folder, the limits, and where their company stands
- `engine/setup.ts` (new): taking files, reading them, the 50¢ and "Start over"
- `engine/read-apart.ts`, `engine/read-file.ts` (new), `engine/read.ts`: open a file in a process of its own
- `engine/models/cost.ts`: save the day's spending whole or not at all
- `engine/respond.ts`: keep each company's answers apart, and count all spending in one place
- `auth/gate.ts`: `mine` belongs to whoever is signed in
- `lib/kb/server.ts`, `lib/kb/types.ts`: read a company from its own folder
- `lib/kb/clause.ts`: a rule with an unclear start shows as not in force and needing a review
- `app/api/[tenant]/documents/route.ts` (new), `app/api/[tenant]/ask/route.ts`: the routes

Protected paths:

- `raw/`
- `payments/`
- `lib/shared/`

## Definition of done

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility | exception: nothing on screen changes
- G6 Visual | exception: nothing on screen changes
- G7 Lane
- G8 Readability
- G9 PR hygiene
  G9: about 660 source lines (470 x 1.4), in three pull requests: where a company stands and opening files safely, about 220, the setup engine, about 250, then the gate and the routes, about 190. Stop and ask past 350 in any.
  Split: PR 1 where a company stands, and opening files safely; PR 2 the setup engine; PR 3 the gate and routes
  Riskiest slice: the setup engine. Why riskiest: it spends real money and holds private files
- G10 Taste | exception: nothing on screen changes
- G11 Motion | exception: nothing on screen changes

Build-session artefacts the PR gate checks: the assumptions log, a passing test run in `.atelier/tests.json`, and a reviewed critique ending in a `Verdict:` line.

## Open questions

- Do six real documents fit in 50¢? The worst case for the samples is about 88¢, and what they really cost is unknown until the paid run. Owner: Bernardo, with that run
