/** The six sample documents as the server says they stand. A test keeps them the same as the saved results. */
import type { SetupDocument } from "../../components/documents/documents.ts";

const read = (name: string, rules: number, more: Partial<SetupDocument> = {}): SetupDocument => ({ name, state: "read", reason: null, rules, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [], ...more });

export const SAMPLE_DOCUMENTS: SetupDocument[] = [
  read("front-desk-notes.md", 36, { disagrees_with: ["membership-terms.pdf"] }),
  read("guest-passes.docx", 31),
  read("house-rules.html", 44),
  read("membership-terms-2025.pdf", 46, { older: 14, gone: 1 }),
  read("membership-terms.pdf", 56, { disagrees_with: ["front-desk-notes.md"] }),
  read("signed-waiver-scan.pdf", 0, { state: "not-read", reason: "pictures", picture_pages: [1, 2] }),
];
