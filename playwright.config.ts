import { defineConfig } from "@playwright/test";

// Only the Storybook network-block test (docs/plans/phase-2.md, section 5).
// It serves storybook-static/ itself; there is no webServer here.
export default defineConfig({
  testDir: "tests/storybook",
  testMatch: "*.spec.ts",
  reporter: "list",
  use: { browserName: "chromium", headless: true },
});
