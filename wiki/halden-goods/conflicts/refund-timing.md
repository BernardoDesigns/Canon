---
id: "halden-goods/conflicts/refund-timing"
type: "conflict"
tenant: "halden-goods"
title: "Refund timing: 10 business days vs 5 days"
sources: ["raw/halden-goods/2026-11-20/terms-of-service.md#4-returns-and-refunds", "raw/halden-goods/2026-11-20/shipping.html#returns-and-refunds"]
status: "needs-review"
updated: "2026-12-23"
between: ["halden-goods/clauses/refund-timing-terms@v1", "halden-goods/clauses/refund-timing-shipping@v1"]
kind: "contradiction"
resolution: "open"
settled_by: ["halden-goods/clauses/refund-timing-answer@v1"]
---

Two current sources give different refund times.

- [[halden-goods/clauses/refund-timing-terms@v1]] (Terms of Service, updated March 1, 2026): processed within **10 business days** of receiving the return, after inspection.
- [[halden-goods/clauses/refund-timing-shipping@v1]] (shipping page, updated April 10, 2026): issued within **5 days** of receiving the return.

They may describe different steps (processing vs issuing) or one may be out of date. [Inference] The shipping page is newer, but newer doesn't make it authoritative, and the returns policy points to the Terms for refund timing.

[Inference] Labelled a contradiction because both pages are current, both count from receiving the return, and neither says it means a different step.

A person answered this in Review on December 23, 2026: [[halden-goods/clauses/refund-timing-answer@v1]]. From that day an answer about refund timing quotes the person. For an earlier day it must cite both documents or escalate. The conflict stays open, because the documents still disagree.
