# Hosting the read-only demo

The demo runs on Vercel as the project `canon`, in the owner's team. It shows recorded answers only: no AI model, no sign-in, no database, no keys.

## How it is set up

- **Where it comes from**: every push to `main` on GitHub builds a new copy. Other branches build nothing (`vercel.json`). A branch cut before that file was on `main` doesn't have the rule, so a push to one would still build a copy, behind the same protection.
- **Settings**: one, `DEMO_MODE=readonly`, for both Production and Preview. "Automatically expose System Environment Variables" stays on, because the build looks for Vercel's own `VERCEL` setting. Without `DEMO_MODE` the build stops on purpose, because the full app keeps files and Vercel can't (`auth/env.ts`).
- **Who can open it**: everyone, at the main address, since 1.0. Protection is "Standard Protection", so the separate address of each build still asks for a Vercel sign-in. Never make a share link or a "Protection Bypass for Automation" secret for those.
- **The request limit**: 20 a minute from one address, counted in memory. Each running copy counts for itself, so on Vercel it is a little loose. No request costs money.

## Try it here first

```
DEMO_MODE=readonly npm run build
DEMO_MODE=readonly npx next start
```

GitHub does the same for every pull request, with no right to write to disk, and opens every page (`tests/hosted/`).

## Take it down

In Vercel, open the project, then Settings, then the bottom of General, and delete the project. Nothing is kept there, so nothing is lost. To stop only new copies, disconnect GitHub under Settings, Git.

## Closing it again

In Vercel, open the project, then Settings, then Deployment Protection. Change "Standard Protection" to "All Deployments". Only members of the Vercel team can open it after that. Nothing else changes.
