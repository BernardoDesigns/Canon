# SPEC: the bookshelf on every page, and Ask first

Status: approved for build

Gaps: 4, 4 answered
- Gap 1: Does the shelf go when a session ends partway? | answer: your picks, shown the full list: it stays, it holds nothing private | Bernardo, 2026-12-24 00:02
- Gap 2: When are the rules tried again after a failure? | answer: your picks, shown the full list: on the next page, never on a timer | Bernardo, 2026-12-24 00:02
- Gap 3: Does "Canon" pressed from another page open a kept answer or the question? | answer: your picks, shown the full list: the answer, as the menu's Ask does. Pressed on the answer, it goes to the question | Bernardo, 2026-12-24 00:02
- Gap 4: Does the phone menu's Ask go back to the question from an answer? | answer: your picks, shown the full list: yes, the same as "Canon" | Bernardo, 2026-12-24 00:02

Their words, on the card with the full list and a mockup: "Pick the smallest one that fits and that becomes the standard size. When the side panel is open, it covers the bookshelf". Claude read that as a yes to the rest of the list, and said so.

## Goal

The owner, 2026-12-24: "I want the bookshelf on everypage and I think Ask should be the first navigation item and where you land first after sign in."

The shelf (docs/specs/ask-shelf.md) moves from the Ask page to the app's frame, so it stands on every page of a company. Ask becomes the first item in the menu and the page Canon opens on.

Core task: Open Canon, ask a question, read the answer, then look the rule up in the Wiki.
Core task done when: the rule's page is open

## User and core tension

User: a support lead in the middle of a conversation with a customer, who needs an answer they can check before relying on it.

The shelf should feel like part of the room on every page, and never cost the page any room or legibility.

Promises:

- the shelf is on every page
- Ask is the first item in the menu, and where you land

## Acceptance criteria

The shelf's place

- [ ] It keeps the look and the rules of docs/specs/ask-shelf.md: one book for each policy, one line for each rule, divider color, bottom right of the window, hidden from screen readers, never pressed, not there when the rules can't be loaded.
- [ ] It has one standard size on every page: a 14.5rem by 20rem box (232 by 320px), the most that fits beside the Wiki on a 1440px window. The books keep their shape inside it. On a window under about 530px tall it shrinks to 60% of the height.
- [ ] No text, line or control of the page is ever drawn over it, and it never makes a page scroll. A window with no room for it has none: it shows from 80rem (1280px) on Ask, Review, Evals and a clause's own page, from 90rem (1440px) on the Wiki, and from 75rem (1200px) on the Graph view.
- [ ] A side panel that opens covers it: the clause beside an answer, and a pressed rule's words on the Graph view. Until a rule is pressed there, there is no panel, and the shelf stands in the room left for it. It is back when the panel closes.
- [ ] On phones there is no shelf.
- [ ] While a page loads, is empty or fails to load, the shelf still stands if the rules are known. Moving between pages of a company neither asks for the rules again nor fades the shelf in again.
- [ ] Someone who opens Canon signed out sees no shelf, because the rules need a sign-in. When a session ends partway, the shelf stays.
- [ ] When the rules fail to load, they are asked for once more on the next page, never on a timer.

Ask first

- [ ] The menu's order is Ask, Wiki, Review, Evals, on desktop and in the phone menu.
- [ ] Canon's root address, a company's bare address and the "Canon" name in the header open Ask.
- [ ] Pressing "Canon", or Ask in the phone menu, while an answer is open goes back to the question, as "Ask another question" does. Pressed on another page, both open Ask as it was left.
- [ ] Signing in from Ask lands on Ask. Signing in from a page someone opened by its own link goes back to that page, as today.
- [ ] Switching company from a page that isn't one of the four sections, such as a clause, opens the other company's Ask.

## States to cover

Default, selected (Graph), panel open (answer), loading, failed, signed out, phone. Both themes.

## Out of scope

The login screen, document upload and onboarding, which are planned separately. Nothing in `auth/`, `app/api/`, `lib/kb/`, `engine/` or `raw/` changes.

## Visual baseline

Sketch: docs/sketches/ask-shelf/, option 3, already built on Ask in PR 106.

## Motion to cover

The shelf's existing fade in, once per visit. None with reduced motion. No motion when it goes or changes size.
