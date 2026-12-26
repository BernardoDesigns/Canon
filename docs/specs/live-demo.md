# SPEC: Live questions in the demo

Gaps: 9, 9 answered
- Gap 1: What happens to the question box after Ask, and after a failure? | answer: "Yes to all nine", to the full list with this pick: it goes when Ask is pressed and the focus goes to the question as a heading. After a failure it comes back with the words in it | Bernardo, 2026-12-26 05:26
- Gap 2: Do the quoted rules stay open, when sources start closed everywhere else? | answer: "Yes to all nine", to the full list with this pick: after someone watched Canon work, the quoted rule stays open. Everywhere else sources start closed | Bernardo, 2026-12-26 05:26
- Gap 3: Is the AI asked when no rule matches? | answer: "Yes to all nine", to the full list with this pick: no. Canon says so and hands off, which is free. It still counts as one of the visitor's 10 | Bernardo, 2026-12-26 05:26
- Gap 4: When does a visitor learn that a limit is reached? | answer: "Yes to all nine", to the full list with this pick: when the page opens, before typing. Looking doesn't count as a question | Bernardo, 2026-12-26 05:26
- Gap 5: Which store holds the counts? | answer: "Yes to all nine", to the full list with this pick: Upstash Redis on its free plan, which the owner adds from Vercel | Bernardo, 2026-12-26 05:26
- Gap 6: What does the page show at a limit? | answer: "Yes to all nine", to the full list with this pick: the box stays, Ask is off, and the recorded questions show below in place of the suggestions | Bernardo, 2026-12-26 05:26
- Gap 7: What shows when the AI account itself stops working? | answer: "Yes to all nine", to the full list with this pick: "Live answers aren't working right now." and the recorded questions. A one-off error keeps "Ask again" | Bernardo, 2026-12-26 05:26
- Gap 8: Which five questions are suggested, and for which date? | answer: "Yes to all nine", to the full list with this pick: the first different recorded questions that have an answer, asked as of today | Bernardo, 2026-12-26 05:26
- Gap 9: Does a handoff show the count line too? | answer: "Yes to all nine", to the full list with this pick: yes, such as "39 rules searched, 8 read, none quoted" | Bernardo, 2026-12-26 05:26

Times are UTC.

Who can ask and what it may cost was picked by the owner on 2026-12-26 05:14 UTC: "Anyone, up to $2 a day".

## Goal

A visitor to the public demo types their own question and watches Canon find the answer in the company's documents: the rules it searched, the ones it picked, the answer being written and its quotes being checked. The owner's words, 2026-12-26: "the entire idea is to see the user ask a question and see the model work to find the answer". It replaces the recorded list as the first thing on Ask. The recorded answers stay as what a visitor gets when the day's money is gone.

Core task: Ask a question of your own and read an answer that quotes a document.
Core task done when: "Quoted from source"
Form after an edit: "Your question" keeps what was typed, and shows it again if the question fails
Focus when gone: the question box goes when Ask is pressed, focus lands on the question as a heading
Button version: the recorded demo, which stays as the fallback. Model needed for: answering a question nobody wrote down before

## User and core tension

User: someone who has two minutes and a link, such as a person hiring a designer, not signed in to anything
Arrives from: the README, the case study or a shared link, signed out

They want to test it with anything they like, and every question is on the owner's bill. Where the two pull apart, the bill wins, and a visitor who meets a limit still gets something to read.

Promises:

- never more than $2 a day
  Check: `npx vitest run tests/auth/ledger.test.ts` | against: fake
  Kept when: "refuses a question the day's money can't cover, with many asked at once"
- it shows only what Canon really does
  Check: `npx vitest run tests/engine/steps.test.ts` | against: fake
  Kept when: "every step comes from the run it describes"

## Acceptance criteria

Who can ask, and the limits

- [ ] In the public demo with live questions on, anyone can ask, with no sign-in, in all three companies.
- [ ] A question counts as one of the 10 even when no rule matches.
- [ ] One visitor gets 10 live questions a day. A visitor is an internet address, so people in one office share the 10. For the newer kind of address (IPv6) the first half counts, because one person holds the whole second half. The day starts at midnight UTC.
- [ ] A question that fails gives itself back, as in the full app.
- [ ] All live questions together stop at $2 a day. Before a question is sent, the most it could cost is set aside in one shared count, and what it did cost replaces that when it ends. So many questions at once can't pass the limit, and one cut off halfway stays counted at its highest price.
- [ ] The shared count and the visitors' counts live in one hosted store. An internet address is never saved there: only a scrambled form of it that changes every day, and both counts are deleted after 26 hours.
- [ ] When the store can't be reached, no live question is sent. The visitor gets the recorded questions.
- [ ] The question and the answer are never written to a log. What a question cost, how long it took and how it ended are.

Turning it on and off

- [ ] A setting on the hosted copy, `DEMO_LIVE=on`, turns it on. Without it the demo is what it is today, with no model.
- [ ] With it on, a build stops when the AI key or the store's address or token is missing, and names which one. It never shows a value.
- [ ] Everything else the demo refuses stays refused: review decisions, documents of one's own, signing in.
- [ ] `docs/hosting.md` says how to set it up, how to turn it off in a minute, and what each setting is for.

The page

- [ ] Ask opens on the question box and date that the full app has. The line under the title says "Ask about Halden Goods' policies. Canon answers only from its documents, and quotes them.", with the company's own name.
- [ ] Under the box: "Your question goes to Claude, an AI model made by Anthropic. Don't include anything private. You can ask 10 a day."
- [ ] Below the button, "Or try one of these" lists five questions that have an answer. Pressing one puts it in the box and moves the focus there. It isn't sent until Ask is pressed.
- [ ] In "Your company", with no documents in, Ask says what it says today.
- [ ] When a visitor's 10 are used, the message above Ask says "You've asked today's 10 questions." and when they can ask again, in their own time. When the day's money is gone: "The demo has used today's budget for live answers." and the same time. When live answers can't be reached: "Live answers aren't working right now."
- [ ] A limit already reached shows as soon as the page opens. With each of those three, the box stays, Ask is off, and the recorded questions show in place of the suggestions, with "These answers were recorded earlier." Picking one shows its answer, as today.

Watching it work

- [ ] After Ask, the question moves to the top as a heading and Canon's steps show under it, each when it happens: "Searching 39 rules", "Picking the rules that could answer it", "Reading 8 rules and writing an answer", "Checking the quotes, word for word". The numbers are the real ones.
- [ ] The rules Canon picked show under the step, each with its title and its words.
- [ ] When the answer is there, the rules it didn't quote fold away and the ones it did become the answer's sources, already open. The line "39 rules searched, 8 read, 1 quoted" stays under the answer. A handoff has it too, ending in "none quoted".
- [ ] When the first answer fails its check, the step says "A quote didn't match. Writing it again." When Canon hands the question to a person, every rule folds away and the handoff card shows.
- [ ] When nothing matched, the second step says "No rule matched", no rules show, and Canon hands the question to a person without asking the AI.
- [ ] A step that takes no time stays on the screen for at least 0.6 seconds, so it can be read. That never holds a finished answer back by more than 1.2 seconds in all.
- [ ] After 10 seconds of writing, "Still working" shows as it does today.
- [ ] A screen reader hears each step once and then the answer, and never the list of rules by itself.
- [ ] The full app shows the same steps, because it is the same page.

## States to cover

- default
- empty
- least room
- selected | does not apply: nothing here is picked from a set
- shortest content
- pending
- failed
- low confidence
- overridden | does not apply: a visitor can't change an answer
- out of scope
- answers with actions | does not apply: an answer has quotes to open and nothing to do
- asking, with no steps back yet
- searching, picking, writing, checking
- no rule matched
- a quote didn't match, writing again
- answered with one quote, with several, with sources that disagree
- handed to a person
- failed halfway through, and the connection lost halfway through
- the visitor's 10 used, the day's money gone, live answers not reachable
- 20 requests in a minute
- "Your company" empty and filled
- live questions off

## Data to cover

- a company with 39 rules, and the climbing gym with about 200
- one rule picked, and eight long ones on a phone
- a question of 1,000 characters
- a question that tells Canon to ignore its rules

## Motion to cover

- rules-arrive | state: pending | starts: response picked after click on Ask
- rules-fold | state: default | starts: response answered after click on Ask

The rules come in one after the other, 110 ms apart. The unused ones fold away together, in 400 ms. For someone who asked for less motion, both happen at once and nothing moves.

## Visual baseline

New: the steps in light and dark, at 1440 and 375.

Sketch: `docs/sketches/watch-canon-work/`

## Out of scope and protected paths

Out of scope:

- visitors' own documents, which need private storage
- follow-up questions: each question stands alone
- sign-in on the hosted copy

Protected paths this build must change, each covered by the owner's pick of 2026-12-26 05:14 UTC, whose card named them: `auth/`, `app/api/`, `engine/`, `lib/kb/`. Not touched: `raw/`.

No new package: the store is called over plain web requests.

## Definition of done

Four pull requests, each under 350 source lines, in this order: the shared counts and the setting; the live route and its steps; the steps on the page; the demo's Ask page with the limits and the fallback. The demo changes for visitors only when `DEMO_LIVE` is set.

- G1 System fidelity, G2 Types, G3 Lint/format, G4 Tests, G5 Accessibility, G6 Visual, G7 Lane, G8 Readability, G9 PR hygiene, G10 Taste, G11 Motion

## Open questions

none
