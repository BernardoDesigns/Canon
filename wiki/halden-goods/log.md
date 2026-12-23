# Compile log: halden-goods

Append-only. One entry per operation.

## 2026-11-22 · compile · first full compile

- Raw files compiled (9): `raw/halden-goods/2026-01-15/returns-policy.md`, `raw/halden-goods/2026-11-20/returns-policy.md`, `raw/halden-goods/2026-11-20/terms-of-service.md`, `raw/halden-goods/2026-11-20/shipping.html`, `raw/halden-goods/2026-11-20/privacy-policy.pdf`, `raw/halden-goods/2026-11-20/warranty.md`, `raw/halden-goods/2026-11-20/community-guidelines.md`, `raw/halden-goods/2026-11-20/brand-voice.md`, `raw/halden-goods/2026-11-20/staff-time-off.md`
- Pages created: 9 sources, 9 policies, 38 clauses, 1 conflict, 1 topic
- Clause versions: [[halden-goods/clauses/returns-window@v1]] superseded by [[halden-goods/clauses/returns-window@v2]] (30 to 14 days, effective 2026-03-01)
- Conflicts opened: [[halden-goods/conflicts/refund-timing]]
- Flags: none
- Lint: 0 errors, 1 warning (open conflict, expected)

## 2026-12-22 · compile · conflict labels

- Raw files compiled (0): no new sources. The schema now asks for a `kind` on every conflict page
- Pages updated: [[halden-goods/conflicts/refund-timing]], labelled `contradiction`, still open
- Flags: none
- Lint: 0 errors, 1 warning (open conflict, expected)

## 2026-12-22 · compile · open questions as items

- Raw files compiled (0): no new sources. The schema now asks for one item per question, with an id, kind, owner, status, date and source
- Pages updated: `open-questions.md`, now one item per question: `refund-timing` and `gift-cards`. The note about brand voice left the list, because it is about Canon and the decisions log has it
- Flags: none
- Lint: 0 errors, 1 warning (open conflict, expected)

## 2026-12-23 · compile · a person's answer about gift cards

- Raw files compiled (1): `raw/halden-goods/2026-12-23/answer-gift-cards.md`, written by `npm run answers` from a decision saved in Review
- Pages created: 1 source, 1 policy, 1 clause: [[halden-goods/clauses/gift-cards-cash@v1]], in force from the day it was answered
- Open questions: `gift-cards` stays as filed. Its decision is in `review/`
- Flags: none
- Lint: 0 errors, 1 warning (open conflict, expected)

## 2026-12-23 · compile · a person's answer about refund timing

- Raw files compiled (1): `raw/halden-goods/2026-12-23/answer-refund-timing.md`, written by `npm run answers` from a decision saved in Review
- Pages created: 1 source, 1 clause: [[halden-goods/clauses/refund-timing-answer@v1]], in force from the day it was answered
- Pages updated: [[halden-goods/conflicts/refund-timing]] lists the clause in `settled_by` and stays open, [[halden-goods/policies/refunds]], [[halden-goods/topics/refunds]]
- Open questions: `refund-timing` stays as filed. Its decision is in `review/`
- Flags: none
- Lint: 0 errors, 1 warning (open conflict, expected)
