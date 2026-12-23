# Sketch: eval-question

For S8 in `docs/PLAN.md`. `template.html` plus `build.mjs` makes `sketch.html` from three saved live runs in `evals/`. Nothing here calls a model.

## Inputs

- User: whoever changed a document, a rule or the engine, checking that nothing broke
- Arrives from: a question in the "Every question" list on the Evals page
- Options: 4
- Surface: one question from one eval run
- Look: hand-built with Carbon's colors, type and spacing. Not the real components
- Kind: interactive

## Options

- opt-a | Two steps: Canon searches, then it answers. The step that broke is marked, and a step opens its evidence
- opt-b | Side by side: what should have happened, next to what Canon did
- opt-c | One sentence: the reason in large type, with everything else folded behind one line
- opt-d | In the list: no new page. The question opens where it sits

Results to try: five real ones (Halden's rug, cracked vase, price match and return window questions, and Brightwater's phishing question) and one made up, an answer that quotes another company's document. That has never happened.

## Pick

- Pick: opt-c, 2026-12-23. In the owner's words: "I like C because its the simplest and still gives you a path to dig deeper"
- Changed after the pick, in the owner's words: "we need more than a red x icon tho.. its ambiguous". The icon now always has words beside it, "Failed this test" or "Passed this test"
- Confirmed with the words in place, 2026-12-23: "I like C, failed this test"

## Found on the way, for the SPEC

- Saved runs hold the ids of the rules the model read. The question set names a rule by its document and words. All of today's expected quotes match exactly one clause each, so a search miss can be told from an answer miss with no new paid run.
- The sketch's sentences only fit the cases it shows. Over all the saved live runs, three answers quoted the right rule and still failed, and two failures come from a test that names no rule. The sketch would have blamed the answer for not having the rule, or claimed a rule nobody named. The SPEC's table has a line for each.
- Four passes are for a rule that wasn't there yet when the run was made, so a pass can't always say "found the right rule".
- The sketch stops at the run of 5:28 PM UTC on 2026-12-23, so it says the rug was wrong in 9 runs. A later run makes it 10.
