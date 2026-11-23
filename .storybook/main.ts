import type { StorybookConfig } from "@storybook/nextjs-vite";

// docs/plans/phase-2.md, section 3.
const config: StorybookConfig = {
  framework: "@storybook/nextjs-vite",
  stories: ["../stories/**/*.stories.tsx"],
  addons: ["@storybook/addon-themes"],
  core: {
    // Storybook reports usage to its own servers by default. Off, like IBM's
    // telemetry in package.json: nothing about this repo leaves the machine.
    disableTelemetry: true,
    enableCrashReports: false,
    // failures.md F31: only matters when devup runs with DEV_TUNNEL_HOST=public.
    allowedHosts: [".trycloudflare.com"],
  },
};

export default config;
