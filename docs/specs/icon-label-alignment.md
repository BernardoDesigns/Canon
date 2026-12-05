# SPEC: Icon and label alignment sweep

## Goal

Canon's own icon and label pairs read as one aligned unit, by one measured rule: the icon sits optically on line one's cap band, and a label in a pill is optically centred in it, at every width from 375 up. Carbon's own pairings are left as they are; measuring and reporting them is a follow-up SPEC ([icon-label-alignment-carbon.md](icon-label-alignment-carbon.md)). Why: Canon asks people to trust its answers, and small visual misalignments quietly undercut that, especially for a demo visitor judging the product.

This is the design follow-up in `docs/PLAN.md` (#40), with the S4b-1d "Conflicting" tag as the first example. There is no Core task line: nothing here is a task a person does, so the build isn't walked. The proof is the owner's eye on the check's 2x shots plus the measured criteria.

The pairings in this SPEC: 1, the Conflicting tag (`components/answer/Quotes.tsx`); 2, the policy age indicator (`Quotes.tsx`); 3, the copy outcome indicators, succeeded and failed (`components/answer/CopyForHuman.tsx`). Plus the confidence tag (`components/answer/AnswerCard.tsx`), a pill with no icon.

## User and core tension

Two readers: a support lead scanning an answer before passing it on, and a demo visitor judging the product. Optical rightness against system fidelity: fixing what the eye sees means departing from Carbon's box geometry, and every departure is a one-off that can drift from the system. The rule wins: Canon departs from Carbon only through the one shared, measured rule, and leaves Carbon's own pairings alone unless the owner decides one by one.

Tiebreaker: if the rule and readability at 375 ever pull apart, readability wins. The pill grows, words stay whole, and the rule bends around it.

## Acceptance criteria

The rules, set by the owner's chosen look (F2, see Visual baseline), not by theory:

- **Icon rule:** the icon's ink centroid sits 0.07 cap heights below the centre of line one's cap band (0.58px at 12px, 0.68px at 14px), ± 0.5px.
- **Container rule:** in a container with a visible edge, line one's cap band is centred in the container, ± 0.5px, when the label fits on one line.

How they are measured: the ink centroid is the alpha-weighted mean row of the icon's svg, rasterised at 16x. The cap band runs from the baseline (the bottom of a zero-size inline-block probe at the start of line one) up by the cap height (canvas `measureText("H").actualBoundingBoxAscent`, with the canvas font built from the element's computed `font-style`, `font-weight`, `font-size` and `font-family`, never the `font` shorthand, which Chrome can return empty).

- [ ] 1. A Playwright check at `deviceScaleFactor: 2` measures pairings 1 to 3 and the confidence tag in light and dark. It waits for `document.fonts.ready`, fails if the IBM Plex Sans face isn't `loaded`, and builds the canvas font from its computed parts.
- [ ] 2. Icon rule: for pairings 1 to 3, the icon's ink centroid sits 0.07 cap heights below line one's cap-band centre, ± 0.5px, at 375, 768, 900 and 1280.
- [ ] 3. Container rule: in a container with a visible edge (the tag's pill), line one's cap band is centred in the container, ± 0.5px, when the label fits on one line.
- [ ] 4. A one-line Conflicting tag is 24px tall, ± 0.5px, measured at 2x.
- [ ] 5. A wrapped tag grows with its text. Every line's ink sits inside the border, and the icon stays on line one by the icon rule.
- [ ] 6. Tag text breaks only between words. A single unbreakable string longer than the line still breaks rather than overflowing, covered by a story with a long unbreakable title. That title has no colon, so the whole string is the tag, and a unit test checks that its short name is the whole string. The story's 2x shot at 375 shows a break inside that string, and nowhere else in the tag.
- [ ] 7. Failing first: the check, run against `main`'s Conflicting tag, fails on both the icon rule and the container rule, and that run is committed before the fix.
- [ ] 8. The label trim uses `text-box: trim-both cap alphabetic`, with a padding fallback under `@supports not`.
- [ ] 9. The check saves a 2x shot of every pairing it measures, and the critique names them.
- [ ] 10. Tag text is never ellipsized at 375, 900 or 1280, as S4b-1d already requires.
- [ ] 11. No accessible name, role or announcement changes on any pairing. A test takes an ARIA snapshot of each pairing's card story on `main`, committed with the failing-first run in criterion 7, and asserts the same snapshot after the fix.
- [ ] 12. The confidence tag ("Low confidence", "Medium confidence") follows the container rule: line one's cap band centred, ± 0.5px, in a pill at least 24px tall that grows if it wraps. It has no icon.
- [ ] 13. The shared rule ships as one reusable piece: named SCSS mixins (or classes) for the icon rule and the container rule, in one partial, documented in that partial (what each rule does, how a pair or pill opts in, and the measured offset). Pairings 1 to 3 and the confidence tag use it, with no copies of its values elsewhere, so S4b-2a's new pairings can opt in from day one. New values live in that SCSS, not in Canon's tokens.
- [ ] 14. The check runs in Playwright's Chromium, WebKit and Firefox, and records per engine whether `text-box: trim-both cap alphabetic` was supported, so every run says which path it measured. Criteria 2, 3, 4, 5 and 12 must pass in Chromium and WebKit. Firefox results are recorded, and a Firefox miss is reported, not a fail, while Firefox can't launch in the build sandbox (Open questions).
- [ ] 15. The `text-box` fallback is its own named mixin. The shipped rule picks between the `text-box` mixin and the fallback mixin with `@supports`, with no test-only code in shipped CSS. A story applies the fallback mixin directly, and the check measures that story in Chromium against the same rules and the same 0.5px tolerance. This criterion passes when the fallback story is measured and its numbers are in the PR. A miss of the 0.5px tolerance is listed under Open questions for the owner and never forces `revise` on its own.

## States to cover

- default
- tag one line
- tag wrapped
- longest string
- unbreakable string
- old policy
- copied
- copy blocked
- confidence tag

## Data to cover

- Longest realistic string: a conflict title. The real data's longest is 41 characters ("Refund timing: 10 business days vs 5 days"). The hand-made no-colon story from S4b-1d uses 61 ("Refund timing differs between the terms and the shipping page"), which makes a 74-character tag: two lines at 375, one line at 900 and 1280.
- Unbreakable string: a hand-made conflict title with no colon, so the whole string is the tag: "halden_goods.example/policies/returns_and_refunds_2026_terms_of_service" (71 characters, made up). Underscores, not hyphens: Chrome can break after a hyphen, which would let the string wrap cleanly and never exercise `overflow-wrap`. With no hyphen, space or colon it is one run of about 440px, longer than the tag's line at 375 (about 280px), so it has to break inside the string.
- Missing optional fields: none. `OpenConflict` requires its title, and the indicators' and the confidence tag's labels are always set (`lib/kb/types.ts`, `components/answer/AnswerCard.tsx:16`).
- Counts: not applicable. Each pairing is measured on its own; the count of conflicts per quote is S4b-1d's and stays covered there. No `empty`, `one item` or `many items` state is added (the spec gate will flag this, as in finding 11; `/build` doesn't run it).
- Fixture source: the recorded refund answer in `lib/kb/fixtures/halden-goods.ts` (read only), the hand-made answers already in `stories/answer/AnswerCard.stories.tsx`, and the new made-up no-colon URL title, labelled as made up in the story.

## Motion to cover

none, no motion

## Visual baseline

The owner's chosen look, as 2x shots in `docs/specs/icon-label-alignment/` (taken 2026-12-05 from a scratch story that has since been deleted):

- `before-375.light@2x.png`, `before-1280.light@2x.png`: `main`'s card today (the recorded refund answer), for comparison.
- `after-375`, `after-900`, `after-1280`, each `.light@2x.png` and `.dark@2x.png`: F2, the target for the Conflicting tag, with the refund answer and the 74-character no-colon tag. Only the Conflicting tag has the new look in these shots; the confidence tag beside it is still `main`'s (criterion 12 is checked by numbers, not by these shots).
- `rule-on-shapes.light@2x.png`, `rule-on-shapes.dark@2x.png`: copy succeeded, copy failed and the policy age triangle, as now and by the icon rule.

Everything else matches the card stories in `stories/answer/AnswerCard.stories.tsx`.

## Out of scope and protected paths

Out of scope:

- Widths below 375. 375 is the narrowest width Canon designs for.
- The tag's words and the short-name rule (S4b-1d). The sweep moves pixels only.
- The card's layout outside the pills: spacing, order, the quote blocks.
- Icon choices and sizes. No new or swapped icons.
- Canon's tokens (`theme/canon-theme.ts`, `theme/canon-tokens.css`). New values live in the shared rule's SCSS (criterion 13).
- Live asking (S4b-2a) and the parked Storybook 11 upgrade.
- Carbon's own pairings (the Copy button, side nav links, the three notifications, `InlineLoading`, the AI label): not measured, not changed. Measuring and reporting them is [icon-label-alignment-carbon.md](icon-label-alignment-carbon.md), after S4b-2a.
- Not pairings, so not measured: the theme switch (icon only), the empty-state pictogram (stacked above its text), the retry button (no icon).

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- Canon's locks, from `.claude/lane-rules.json`: `engine/`, `app/api/`, `lib/kb/`, `raw/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility
- G6 Visual. The harness's 1x shots pass the gate; the check's 2x shots come on top (criterion 9).
- G7 Lane
- G8 Readability
- G9 PR hygiene. Exception: no feature flag. Every surface touched is already live through the #36 demo page, and this changes how they look, not what they are. Canon isn't hosted, so there's no one to roll out to.
- G10 Taste
- G11 Motion

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Also on the final commit, recorded through `run-tests.sh` so the Critic can confirm the whole chain from `tests.json`: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run check:evals`, `bash tests/release-notes/check.sh`, `npm run build`, `npm run test:storybook`.

In place of a walk (no Core task): the owner reviews the check's 2x shots against `docs/specs/icon-label-alignment/`, then checks the demo page in the real app in demo mode at 375 and at desktop width, in Chrome and in Safari, before merging.

Size: about 275 source lines with tests, from finished pieces: shared SCSS with both mixins, the fallback mixin and its docs (about 68), applying it to pairings 1 to 3 and the confidence tag (25), the measuring helper with the probe and the ink centroid (90), the Playwright spec for pairings 1 to 3 and the confidence tag across three engines, with the fallback story (68), the unbreakable-title and fallback stories (16), the short-name unit test (5). Stop and ask past 350.

Build notes, so they reach the Builder (all measured at 2x with Plex loaded, 2026-12-05):

- **The target look is F2.** One-line tag: pill 24.00px; cap band 0.02px from the pill's centre; warning triangle's drawn box 1.39px above line one's cap-band centre, ink centroid 0.58px below it. Wrapped at 375: pill 39.95px, ink 7.29px inside the top edge and 5.25px inside the bottom, no mid-word breaks.
- **F2's construction (Conflicting tag):**
  - Pill: `block-size: auto; min-block-size: 1.5rem; align-items: flex-start; padding-block: calc((1.5rem - 1cap) / 2)`. A minimum height, never a fixed one: lines grow the pill.
  - Label: `text-box: trim-both cap alphabetic`. With equal padding, line one's cap band is centred, and the same padding below the last baseline leaves room for descenders.
  - Icon: `align-self: flex-start; block-size: 1rem; margin-block-end: -1rem`. The negative end margin keeps the icon from setting the pill's height. Without it the one-line pill measured 26.39px. Its top margin is derived from the icon rule, not hard-coded: Carbon's `WarningAlt` draws 0.5px above its box's centre, which is why F2's box nudge was 0.9px for a 1.40px drawn offset.
  - Words: `word-break: normal; overflow-wrap: break-word` on the tag. Carbon's tag sets `word-break: break-word` and the card sets `overflow-wrap: anywhere` (`components/answer/answer.module.scss:19`); both split "Conflicting" when tight.
  - Fallback without `text-box`: no trim, and the padding loses the line box's own space above the cap (3.62px) and below the baseline (4px), measured on Plex at 12px/16px. Not seen rendering: Playwright's Chromium 159 and WebKit 27.2 both support `text-box`, which is why criterion 15 measures the fallback mixin through its own story.
- **The rule on other shapes:** copy succeeded and copy failed (circles, 14px text, cap 9.77px) sit 0.17px and 0.15px above the cap-band centre today and move down about 0.85px by the rule. The policy age triangle sits 2.24px below and moves up 1.56px. The owner confirmed all three look right by the rule.
- **Current `main`, for the failing-first run:** the Conflicting tag's label cap band is 2.19px high in the pill, and its icon's ink centroid is 1.66px below the cap-band centre (the rule wants 0.58px below).
- **Measurement traps found while writing this SPEC:** the canvas `font` shorthand can come back empty, leaving canvas on 10px sans-serif; measuring before `document.fonts.ready` reads the fallback font; an icon's drawn box and its ink centroid differ by shape (2px on the warning triangle). The check guards all three (criterion 1).
- Atelier's render harness shoots at 1x only (finding 15), so the 2x shots come from the check itself (criterion 9).

## Open questions

- Firefox won't launch under the build session's sandbox ("Could not find profile folder", 2026-12-05), so whether Firefox 159 supports `text-box` is unknown. If the Builder can't run the Firefox project, the owner runs `npx playwright test --project=firefox` and the PR records the result. Owner: Bernardo.
- If the fallback mixin misses the 0.5px tolerance in its story (criterion 15), the PR reports its numbers and the owner decides. Owner: Bernardo.
