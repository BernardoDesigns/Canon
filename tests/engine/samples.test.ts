/** The sample documents of a made-up climbing gym: what is saved in samples/. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../../engine/paths.ts";
import { documentText } from "../../engine/read.ts";
import type { Saved } from "../../engine/setup-state.ts";
import { normalize } from "../../engine/text.ts";

const SAMPLES = path.join(ROOT, "samples/larkspur-climbing");
const saved = JSON.parse(readFileSync(path.join(SAMPLES, "saved/setup.json"), "utf8")) as Saved;
const sample = (name: string) => path.join(SAMPLES, "start-here", name);

describe("the saved results", () => {
  it("belong to the six documents beside them", () => {
    expect(saved.documents).toHaveLength(6);
    for (const d of saved.documents) expect(createHash("sha256").update(readFileSync(sample(d.name))).digest("hex"), d.name).toBe(d.sha256);
  });

  it("every rule quotes its sample document word for word", async () => {
    let checked = 0;
    for (const d of saved.documents) {
      const read = await documentText(sample(d.name));
      const words = "text" in read ? normalize(read.text) : "";
      for (const { quote } of d.reading?.rules ?? []) {
        expect(words, `${d.name}: ${quote}`).toContain(normalize(quote));
        checked++;
      }
    }
    expect(checked).toBe(213);
  });
});
