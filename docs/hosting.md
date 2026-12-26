# Hosting the public demo

The demo runs on Vercel as the project `canon`, in the owner's team. Nobody signs in, and visitors can change nothing. With one setting on, `DEMO_LIVE`, they can also ask questions of their own, which Claude answers and the owner pays for. Without it the demo shows recorded answers only: no AI model, no database, no keys, no cost.

## How it is set up

- **Where it comes from**: every push to `main` on GitHub builds a new copy. Other branches build nothing (`vercel.json`). A branch cut before that file was on `main` doesn't have the rule, so a push to one would still build a copy, behind the same protection.
- **Settings**: `DEMO_MODE=readonly`, for both Production and Preview, and the four under "Live questions" when those are on. "Automatically expose System Environment Variables" stays on, because the build looks for Vercel's own `VERCEL` setting. Without `DEMO_MODE` the build stops on purpose, because the full app keeps files and Vercel can't (`auth/env.ts`).
- **Who can open it**: everyone, at the main address, since 1.0. Protection is "Standard Protection", so the separate address of each build still asks for a Vercel sign-in. Never make a share link or a "Protection Bypass for Automation" secret for those.
- **The request limit**: 20 a minute from one address, counted in memory. Each running copy counts for itself, so on Vercel it is a little loose. Only a live question costs money, and those have limits of their own, below.

## Live questions

What each visitor gets is 10 questions a day, and all visitors together stop at $2 a day. A visitor is an internet address. Both counts start over at midnight UTC. Past a limit the page says so and offers the recorded answers.

| Setting | What it is for |
|---|---|
| `ANTHROPIC_API_KEY` | Pays for the answers. Make it in a Console workspace of its own with a monthly limit, so that nothing here can spend more than that, whatever goes wrong |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | The store with the two counts, because Vercel's copies of the app share no memory. Upstash Redis on its free plan, added from Vercel's Marketplace and connected to `canon`, sets both |
| `DEMO_LIVE=on` | Turns it on. A build stops and names what is missing when one of the three above isn't there |

### Turn it on

1. In the [Claude Console](https://platform.claude.com/settings/workspaces), add a workspace named `canon-demo`. Under its limits, set a monthly spend limit of $65: $2 a day comes to $62 in the longest month. Then create an API key in that workspace.
2. In Vercel, open the project, then Storage. Create an Upstash Redis database on the free plan and connect it to `canon`, for Production only.
3. In Settings, Environment Variables, add `ANTHROPIC_API_KEY` as a sensitive value and `DEMO_LIVE` with the value `on`, both for Production only.
4. In Deployments, redeploy the newest one. Settings only count from the next build.

### Turn it off in a minute

- **Fastest**: disable the API key in the Console. The next question gets "Live answers aren't working right now." and the recorded answers.
- **For good**: remove `DEMO_LIVE` in Vercel and redeploy. The demo is recorded answers only again.

`CANON_DAILY_BUDGET_USD` lowers the $2 a day, after a redeploy. It can't raise it.

### If it stops by itself

Upstash [deletes a free database](https://upstash.com/docs/redis/help/faq) after about 30 days with no requests, and emails the owner 15 days in. Every visit to Ask is a request, so that takes a month with no visitors. The page then says "Live answers aren't working right now." and shows the recorded answers. Do steps 2 and 4 again: a new database is all it needs, because old counts don't matter.

### What is kept

No question and no answer is stored or logged. The log has what a question cost, how long it took and how it ended. The store has the two counts, under a scrambled form of the address that changes every day, deleted by 2 AM UTC the next day. Questions go to Anthropic to be answered, which the page says under the box.

## Try it here first

```
DEMO_MODE=readonly npm run build
DEMO_MODE=readonly npx next start
```

GitHub does the same for every pull request, with no right to write to disk, and opens every page (`tests/hosted/`). It also starts it with live questions on, with a small server standing in for Claude and the store, so that costs nothing.

## Take it down

In Vercel, open the project, then Settings, then the bottom of General, and delete the project. Then open Storage in the team and delete the Upstash database, which is a thing of its own and doesn't go with the project. It holds only the counts, so nothing is lost. Disable the API key too. To stop only new copies, disconnect GitHub under Settings, Git.

## Closing it again

In Vercel, open the project, then Settings, then Deployment Protection. Change "Standard Protection" to "All Deployments". Only members of the Vercel team can open it after that. Nothing else changes.
