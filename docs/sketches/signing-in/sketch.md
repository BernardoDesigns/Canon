# Sketch: signing-in

## Inputs

- Options: 3
- Finish: polished
- Surface: the Ask page when someone is signed out, loses their session after pressing Ask, or is not on the list
- Real components: AppShell, LiveAsk, FailedRequest, CopyForHuman
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: a panel takes the place of the box, the date and Ask, and shows the question it holds | assumes: nobody types before signing in; the question goes back in the box after signing in
- opt-2 | structure: the box and the date stay, and the button under them changes from Ask to Sign in to ask, with a message above it when something went wrong | assumes: someone can type before signing in; this replaces the 2026-11-23 decision that a panel replaces the box
- opt-3 | structure: the page looks signed in until Ask is pressed, then the failure card under the form gains a sign-in button | assumes: learning it only after pressing Ask is acceptable
Shared: the question and its date come back in the box after signing in, and are never sent on their own

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: the Ask section open, desktop and phone
- LiveAsk | from: components/ask/LiveAsk.tsx | states: empty, question asked
- FailedRequest | from: components/ask/FailedRequest.tsx | states: signed out, not on the list
- CopyForHuman | from: components/answer/CopyForHuman.tsx | states: before copying

## Pick

- Pick: opt-1
- Shot: opt-1-signed-out-desktop.png
- Shot: opt-1-signed-out-phone.png
- Shot: opt-1-session-ended-desktop.png
- Shot: opt-1-session-ended-phone.png
- Shot: opt-1-not-on-the-list-desktop.png
- Shot: opt-1-not-on-the-list-phone.png
- Source: stories/sketches/SigningIn.stories.tsx
- Settings: none
