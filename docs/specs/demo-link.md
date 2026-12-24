# SPEC: The demo on a private link

## Goal

The read-only demo runs on the web, on a link only the owner can open, so everything after it is checked in the place where it will live. This is step 1 of Phase 4. It is first because nothing of Canon has ever run on Vercel, and a surprise is cheapest now.

Core task: Open Canon from a link, pick a question and read its answer with the quote.
Core task done when: "Quoted from source"
Form after an edit: none, no form changes
Focus when gone: none, no control changes
Button version: a hosted copy of recorded answers. Model needed for: nothing, build the button

## User and core tension

User: the owner, who wants to see the demo as a visitor will, on their own phone and computer, before anyone else can
Arrives from: a link, signed in to Vercel

It has to be the real public demo, and nobody else may see it yet. Where the two pull apart, private wins: a wrong setting shows nothing.

Promises:

- a link only you can open
  Check: read, not checked
- it costs nothing per visitor
  Check: `npx vitest run tests/app/demo-no-model.test.ts` | against: fake
  Kept when: "never"

## What was found (2026-12-24)

The finished app was run here the way Vercel runs it: read-only demo, no secrets, and no right to write to disk.

- The pages opened, but every request for their content failed. The gate counts requests in files.
- With the count kept in memory instead, Ask, the Wiki, Review and Evals got their content, with nothing else changed. So the demo needs no database. The hosted one waits for Phase 4b, which has questions and money to count.
- Sign-in addresses under `/api/auth/` failed with a server error, because the demo has no sign-in secret and needs none.

## Acceptance criteria

The app

- [ ] In the read-only demo the gate counts requests in memory. It writes nothing to disk. The full app keeps its files, as today.
- [ ] The limit of 20 requests a minute stays. On Vercel each running copy counts for itself, so the limit there is a little loose. That is fine, because no request in the demo costs money.
- [ ] In the read-only demo nobody is signed in and nobody can sign in: every address under `/api/auth/` answers "not found", and the server logs no error about a missing secret.
- [ ] A build on Vercel that isn't the read-only demo stops, and says: "Only the read-only demo can be hosted for now. Set DEMO_MODE=readonly." So a forgotten setting never puts half an app online.
- [ ] No key of any kind is set on Vercel. `DEMO_MODE` is the only setting.
- [ ] A test starts the finished demo with no secrets and no right to write to disk, and opens Ask, an answer, the Wiki, the Graph view, a rule, Review and Evals in both companies.

Vercel

- [ ] One new project, `canon`, in the owner's Vercel team, connected to the GitHub repo.
- [ ] Its protection is set to all deployments, the main address included, before the first copy goes up. Opened signed out of Vercel, every address asks for a Vercel sign-in.
- [ ] A push to `main` updates it. A push to any other branch builds nothing.
- [ ] No share link is made, because anyone who has one can open the demo.
- [ ] The address is the one Vercel gives. The public one is picked in step 4.

Checked on the link

- [ ] Every page above opens there in both companies, an answer shows its quote, and the server log has no errors.
- [ ] `docs/hosting.md` says in plain words how it is set up, how to take it down, and what changes when it goes public.

## States to cover

Nothing visible: no page changes. The demo's pages keep the states they have.

- read-only demo with no right to write
- full app on a local computer
- built on Vercel without the demo setting
- signed out of Vercel
- sign-in address in the demo

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, nothing on screen changes

Sketch: none, the layout does not change

## Out of scope and protected paths

Out of scope:

- the sample documents in the demo (step 2)
- the public address, search engines and the picture a shared link shows (step 4)
- a hosted database, live questions and real email (Phase 4b)

Protected paths this build must change, each with the owner's OK:

- `auth/`: which store the gate uses, and closing sign-in in the demo

Not touched: `app/api/`, `engine/`, `lib/kb/`, `raw/`.

## Definition of done

One pull request, about 80 source lines, stop at 350. Then the project on Vercel, which needs the owner's yes because it is in their account.

- G2 Types, G3 Lint/format, G4 Tests, G7 Lane, G8 Readability, G9 PR hygiene
- G1 System fidelity | exception: nothing on screen changes
- G5 Accessibility | exception: nothing on screen changes
- G6 Visual | exception: nothing on screen changes
- G10 Taste | exception: nothing on screen changes
- G11 Motion | exception: nothing on screen changes

## Open questions

From the gap test on 2026-12-24, each with the pick Claude would make. The owner answers them before the build starts.

- What does "Sign out" do in the demo? Pick: its page sends people on to where they were, as the sign-in page does, because the demo has no accounts.
- Where does the test that starts the finished demo run? Pick: on GitHub, for every pull request, in a real browser. The pages load their content in the browser, so asking for the page alone would miss the failure found here.
- What if the pages can't find the companies' files on Vercel? Pick: the build lists those folders for Vercel in `next.config.ts` from the start. If the fix would need `engine/`, it stops and asks.

A fourth question was looked up: the owner is the only member of the Vercel team, so "only you" holds as long as no share link is made. `docs/hosting.md` says so.
