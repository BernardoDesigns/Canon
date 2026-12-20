# Sketch: company-switch

Not built. Dropped on 2026-12-20, after the pick: nobody was identified who switches company while asking. `docs/PLAN.md` says why.

## Inputs

- Options: 3
- Finish: polished
- Surface: the notice after switching company, on whichever page the person lands
- Real components: AppShell, TenantSwitcher, LiveAsk, EmptyState
- Look: structure only
- Kind: flat
- Sheet: sheet-desktop.png

## Options

- opt-1 | structure: a line at the top of the page, above its title, which moves the page down | assumes: it stays until it is closed or the person goes to another page
- opt-2 | structure: a message floating over the page's top right corner, which moves nothing | assumes: it stays until it is closed; on a phone it covers part of the title
- opt-3 | structure: a note hanging from the company name in the header, where the switch was made | assumes: it goes at the next click or key press; it covers the title and part of the menu
Shared: the words, agreed on 2026-12-20, and at most one notice, announced once

## Existing UI

- AppShell | from: components/shell/AppShell.tsx | states: Ask open, Wiki open, desktop and phone
- TenantSwitcher | from: components/shell/TenantSwitcher.tsx | states: closed, just after the switch
- LiveAsk | from: components/ask/LiveAsk.tsx | states: empty
- EmptyState | from: components/shell/EmptyState.tsx | states: Wiki

## Pick

- Pick: opt-1
- Shot: opt-1-typed-desktop.png
- Shot: opt-1-typed-phone.png
- Shot: opt-1-waiting-desktop.png
- Shot: opt-1-waiting-phone.png
- Shot: opt-1-wiki-desktop.png
- Shot: opt-1-wiki-phone.png
- Source: sheet-desktop.png
- Settings: none
