/**
 * What the Documents page says (docs/specs/documents-page.md): how each document stands, in words, and what the company
 * has altogether. No React, no fetching. The types are the server's own.
 */
import type { RefusedReason, Setup, SetupDocument } from "../../engine/setup-state.ts";

export type { Setup, SetupDocument };
/** A folder is never sent, so the server has no word for it. */
export type Refused = { name: string; reason: RefusedReason | "folder" };
