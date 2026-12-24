# SPEC: Ask lines up with the other pages, with a shelf beside it

Status: shipped 2026-12-23, PR #106. Its shelf moved to every page, at one smaller size, in docs/specs/shelf-everywhere.md, which wins where the two differ

## Goal

Every page of a company starts at the same left edge. Ask was the only one in the middle, because its two steps share one centered column (docs/specs/ask-two-steps.md). A light drawing holds the space that opens up on its right.

Sketch: docs/sketches/ask-shelf/, option 3.

## Acceptance criteria

The left edge

- [ ] Ask's heading stands at the same place as the Wiki's, Review's and Evals'. Its intro line has their color, and the space under it is theirs.
- [ ] The answer opens at the edge the question had, though the left nav is gone. Beside an open clause the answer takes the nav's room before it gets narrower.

The shelf

- [ ] One book for each of the company's own policies, in the Wiki's order, with a line on its spine for each rule in force, 8 at most. The last book leans on the one before it.
- [ ] It shows only beside the question, from 82rem (1312px) wide. It never reaches the form and never makes the page scroll.
- [ ] It is decoration: screen readers skip it, it can't be pressed, and if the rules can't be loaded it isn't there and nothing is said.
- [ ] Its lines are the divider color in both themes. It fades in, and with reduced motion it is simply there.

## How it is fed

The rules come from the same call the Wiki makes, once per company for as long as its pages are open, and only when there is room for the shelf. The call uses no model and none of the day's questions. It does count toward the limit of 20 requests a minute.

## Left out

- The books don't open their policy. They would then need names, a focus order and a place on a phone, and the Wiki already does that.
- The sign-in panel has no shelf, because the rules need a sign-in.
