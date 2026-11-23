import { redirect } from "next/navigation.js";
import { DEFAULT_SECTION, sectionHref } from "../components/shell/sections.ts";
import { loadTenants } from "../engine/tenants.ts";

/** The root opens the first tenant in config/tenants.yaml. */
export default function Home() {
  const first = loadTenants()[0];
  if (!first) throw new Error("config/tenants.yaml lists no tenants");
  redirect(sectionHref(first.id, DEFAULT_SECTION));
}
