import { defineConfig } from "@playwright/test";

// The Storybook browser suite (docs/plans/phase-2.md, section 5).
// It serves storybook-static/ itself; there is no webServer here.
// Chromium runs every spec. WebKit and Firefox run the alignment check only
// (docs/specs/icon-label-alignment.md, criterion 14). `npm run test:storybook`
// runs Chromium and WebKit; `npm run test:storybook:firefox` runs Firefox.
const ALIGNMENT = "icon-label-alignment*.spec.ts";

export default defineConfig({
  testDir: "tests/storybook",
  testMatch: "*.spec.ts",
  reporter: "list",
  use: { headless: true },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" }, testMatch: ALIGNMENT },
    { name: "firefox", use: { browserName: "firefox" }, testMatch: ALIGNMENT },
  ],
});
