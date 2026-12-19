# Atelier findings

## Findings

- 2026-12-19, quick fix: One date line for answers and failures meant a story waiting for that text passed on the failure, before the answer came. Instead: wait for the answer by its name, "Answer to: (question)", never by words both cards share.
- 2026-12-19, quick fix: Four demo page tests passed with a typo in the date line, "As ofJanuary", because the hidden "How this was made" popover puts those words side by side. Instead: check the text as it reads on the card, and check it is there before checking its order.
- 2026-12-19, sketch first, heavy: A panel that replaces a form took its words from the last request and not from the form, which can be edited while a request fails and is asked again. The panel showed, kept and copied the old question, so a sign-in lost the person's edit. Nothing in the SPEC's states showed it until the owner ruled on it. Instead: for anything that replaces an editable form, ask whose words it shows when the form changed after the last request, and test an edit between two requests, with the form emptied as its own case.
- 2026-12-19, sketch first, heavy: A value handed to Carbon's date picker once, to fill it after signing in, came back later. The picker builds its calendar again each time the box turns read-only (every press of Ask), from the `value` it was given, so the old day replaced the one the person had changed, while the page still held the new one. Nothing failed until a test changed the day and pressed Ask. Instead: give such a picker a value that follows the day in use, and test "change it, press Ask, read the field" for any field filled from outside.
- 2026-12-19, sketch first, heavy: In a story that fakes a visit to another site (a link that would leave the page), a reload done in a capture-phase click handler ran before the link's own handler, so what that handler was meant to save was lost, while the same story passed under the test library's click and failed under a real browser click. Instead: do the faked visit one tick later, after the press has finished, and prove such a story with a real browser click as well as the play function.
- 2026-12-19, sketch first, heavy: The steps for a sign-in check by hand began on a browser that was already signed in, and the email link opened in a new tab while the question waited in the first one, so the owner got stuck twice. Instead: start such steps by signing out, say which tab each step happens in, and run them once yourself before handing them over.
- 2026-12-19, sketch first, heavy: The blind walk never ran, because its tool only looks for a build in the repo the session started in, and this session started in another one. Instead: start the session in the repo being built, until the tool can be pointed at a build elsewhere.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
| 2026-12-19 | When a question is edited after it was sent, the sign-in panel kept the sent one. The owner picked what is in the box now | Critic review, before merge | one Builder pass, about 20 minutes |
