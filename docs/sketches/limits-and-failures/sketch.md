# Sketch: limits-and-failures

## Inputs

- Options: 3
- Finish: polished
- Surface: the Ask page after a server error, the daily limit or an unknown error
- Real components: AppShell, LiveAsk, FailedRequest, RetryButton, CopyForHuman
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: the failure card keeps its shape, and its message gains one sentence saying whether a question was used, or when to come back | assumes: one more sentence is read
- opt-2 | structure: the failure card gains a short labelled list under its message, with today's questions and when to ask again | assumes: the count and the time are worth finding at a glance; "25 of 25" is written by the page, since the server does not send the count
- opt-3 | structure: errors as in opt-1, but the daily limit has no card and sits at the box, above a disabled Ask | assumes: the limit is about the day and not this question; Ask enables itself at midnight UTC
Shared: an unknown error offers Reload page and Copy for a person, as the owner ruled on 2026-12-19

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: the Ask section open, desktop and phone
- LiveAsk | from: components/ask/LiveAsk.tsx | states: question asked
- FailedRequest | from: components/ask/FailedRequest.tsx | states: server error, daily limit, unknown error
- RetryButton | from: components/ask/RetryButton.tsx | states: Ask again, Reload page
- CopyForHuman | from: components/answer/CopyForHuman.tsx | states: before copying

## Pick

- Pick: opt-3
- Shot: opt-3-server-error-desktop.png
- Shot: opt-3-server-error-phone.png
- Shot: opt-3-daily-limit-desktop.png
- Shot: opt-3-daily-limit-phone.png
- Shot: opt-3-unknown-error-desktop.png
- Shot: opt-3-unknown-error-phone.png
- Source: stories/sketches/LimitsAndFailures.stories.tsx
- Settings: none
