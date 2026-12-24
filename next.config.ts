import type { NextConfig } from "next";
import { assertHostable } from "./auth/env.ts";

assertHostable();

const config: NextConfig = {
  // failures.md F19: lets the app hydrate through the `cc` tunnel.
  allowedDevOrigins: ["*.trycloudflare.com"],
  // The companies are files read from disk, so a hosted copy has to bring them along.
  outputFileTracingIncludes: { "/**": ["./config/**", "./demo/**", "./evals/**", "./raw/**", "./review/**", "./wiki/**"] },
};

export default config;
