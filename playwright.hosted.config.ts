import { defineConfig } from "@playwright/test";

// The finished read-only demo, the way Vercel runs it (docs/specs/demo-link.md).
// Build it first: `DEMO_MODE=readonly npm run build`. The suite starts it itself,
// where it can't write to disk, so its own files go to a folder outside the repo.
export default defineConfig({
  testDir: "tests/hosted",
  testMatch: "*.spec.ts",
  reporter: "list",
  outputDir: process.env.RUNNER_TEMP ? `${process.env.RUNNER_TEMP}/hosted` : "/tmp/canon-hosted",
  expect: { timeout: 10_000 },
  use: { headless: true, browserName: "chromium", actionTimeout: 10_000 },
});
