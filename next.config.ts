import type { NextConfig } from "next";

const config: NextConfig = {
  // failures.md F19: lets the app hydrate through the `cc` tunnel.
  allowedDevOrigins: ["*.trycloudflare.com"],
};

export default config;
