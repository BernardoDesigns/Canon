# SPEC: the bookshelf on every page, and Ask first

Status: draft, four gaps with the owner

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
- [ ] The content always wins. The shelf takes only the room to the right of the page's widest content, 32px away from it, and the books shrink to fit that room. No text, line or control is ever drawn over it, and it never makes a page scroll.
- [ ] Ask's question and answer, Review, Evals and a clause's own page have the same 48rem column, so there the shelf stands in the same place at the same size, from an 82rem (1312px) window.
- [ ] The Wiki's list and rules are wider, so there the shelf is narrower on a laptop, from an 87.5rem (1400px) window, and full size on a large screen.
- [ ] The Graph view: it stands in the empty column on the right that says "Press a rule to read its exact words", and goes when a rule is pressed, because the rule's words take that column. From a 75rem (1200px) window, where that column stands beside the table.
- [ ] Beside an answer with a clause open in the panel, the panel takes the shelf's place. It comes back when the panel closes.
- [ ] On narrower windows and phones there is no shelf, as today.
- [ ] While a page loads, is empty or fails to load, the shelf still stands if the rules are known. Moving between pages of a company neither asks for the rules again nor fades the shelf in again.
- [ ] Signed out, there is no shelf, because the rules need a sign-in.

Ask first

- [ ] The menu's order is Ask, Wiki, Review, Evals, on desktop and in the phone menu.
- [ ] Canon's root address, a company's bare address and the "Canon" name in the header open Ask.
- [ ] Pressing "Canon" while an answer is open goes back to the question, as "Ask another question" does.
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
