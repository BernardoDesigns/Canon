# Sketch: eval-scorecard

For S7 in `docs/PLAN.md`. `template.html` plus `build.mjs` makes `sketch.html` from the saved live runs in `evals/`. Nothing here calls a model.

## Inputs

- User: whoever changed a document, a rule or the engine, checking that nothing broke
- Arrives from: Evals in the side nav
- Options: 4
- Surface: the Evals page for one company
- Look: hand-built with Carbon's colors, type and spacing. Not the real components
- Kind: interactive

## Options

- opt-a | Two boxes: answered right, and missed handoffs. Tapping one lists its questions, wrong ones first
- opt-b | One score: answered right minus missed handoffs, then every run as a bar
- opt-c | What changed: what got worse, better, stayed wrong or is new, with the totals underneath
- opt-d | Every question: one square each, grouped by what should have happened

Results to try: the latest run for each company, Halden's first run ever, and one made-up bad day (the latest Halden run with hg-03 and hg-10 flipped).

## Words

- "Missed handoffs" is the plan's leak rate. Called that so it isn't mixed up with the leak test, which checks that no answer uses another company's documents.

## Found on the way, for the SPEC

- The plan wants about half the questions to be ones Canon should hand off. Today it is 4 of 28 for Halden Goods and 2 of 26 for Brightwater Labs, so one miss moves the rate by 25 or 50 points.
- Mock runs can't measure missed handoffs: the mock answers from the top-ranked clause and can't choose to hand off. The plan says this number comes from mock mode for free, and it doesn't. The sketch uses live runs only.
- Four questions, one for Halden Goods and three for Brightwater Labs, accept either outcome. They sit outside both numbers.
- Old runs keep the pass or fail they were given at the time. bw-07's rule changed between its two live runs, so its "got better" is partly a rule change.

## Pick

- Pick: opt-b, 2026-12-23. In the owner's words: "it gives you an actual metric that you can use to see historic performance while also giving you a path way to every question"
- Added after the pick: a run in the history opens its own score and questions, new questions are marked where they start, and "since the run before" compares only the questions both runs asked
