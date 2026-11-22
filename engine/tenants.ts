import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { ROOT } from "./paths.ts";

export interface Tenant {
  id: string;
  name: string;
  kind: string;
  description: string;
}

export function loadTenants(root = ROOT): Tenant[] {
  const file = readFileSync(path.join(root, "config/tenants.yaml"), "utf8");
  const data = parse(file) as { tenants: Tenant[] };
  return data.tenants;
}

/**
 * The one place a tenant id is accepted. Anything that is not a configured
 * tenant id throws, so a bad or tampered id can never become a path.
 */
export function assertTenant(id: unknown, root = ROOT): Tenant {
  const tenant = loadTenants(root).find((t) => t.id === id);
  if (!tenant) throw new Error(`Unknown tenant: ${String(id)}`);
  return tenant;
}
