# Atelier findings

## Findings

- 2026-12-19, quick fix: One date line for answers and failures meant a story waiting for that text passed on the failure, before the answer came. Instead: wait for the answer by its name, "Answer to: (question)", never by words both cards share.
- 2026-12-19, quick fix: Four demo page tests passed with a typo in the date line, "As ofJanuary", because the hidden "How this was made" popover puts those words side by side. Instead: check the text as it reads on the card, and check it is there before checking its order.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
