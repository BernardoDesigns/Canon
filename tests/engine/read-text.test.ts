import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { MAX_DOCUMENT_CHARS } from "../../engine/models/config.ts";
import { ROOT } from "../../engine/paths.ts";
import { sourceText } from "../../engine/raw.ts";
import { documentTextApart } from "../../engine/read-apart.ts";
import { documentText } from "../../engine/read.ts";
import { normalize } from "../../engine/text.ts";

const fixture = (name: string) => path.join(import.meta.dirname, "fixtures", name);
const raw = (name: string) => path.join(ROOT, "raw", name);
const dir = mkdtempSync(path.join(tmpdir(), "canon-read-"));
const made = (name: string, content: string | Buffer) => {
  writeFileSync(path.join(dir, name), content);
  return path.join(dir, name);
};

describe("a document's text, for free", () => {
  it.each(["halden-goods/2026-11-20/terms-of-service.md", "halden-goods/2026-11-20/shipping.html", "halden-goods/2026-11-20/privacy-policy.pdf"])("reads %s the way lint reads it", async (name) => {
    const doc = await documentText(raw(name));
    expect(doc).toMatchObject({ name: path.basename(name), picturePages: [] });
    expect("text" in doc && normalize(doc.text)).toBe(await sourceText(`raw/${name}`));
  });

  it("keeps blocks apart and joins lines that only wrap", async () => {
    const md = "# Guests\nMembers can bring a guest\nonly on Sundays.\n- one\n  more\n- two\n\n| Item | Price |\n|---|---|\n| Towel | $3 |\n";
    expect(await documentText(made("blocks.md", md))).toMatchObject({ text: "Guests\n\nMembers can bring a guest only on Sundays.\n\none more\n\ntwo\n\n| Item | Price |\n\n|---|---|\n\n| Towel | $3 |" });
    const html = "<p>Members can bring a guest<br>\nonly on Sundays.</p><table><tr><td>Towel</td><td>$3</td></tr></table>";
    expect(await documentText(made("blocks.html", html))).toMatchObject({ text: "Members can bring a guest only on Sundays.\n\nTowel $3" });
  });

  it("reads a Word file", async () => {
    expect(await documentText(fixture("locker-rules.docx"))).toMatchObject({ text: expect.stringContaining("Lockers are emptied every night at closing time.") });
  });

  it("reads a PDF with some picture pages, and lists those pages but not the blank one", async () => {
    expect(await documentText(fixture("some-pictures.pdf"))).toMatchObject({ text: "Lockers are emptied every night at closing time.", picturePages: [2, 4] });
  });

  it.each([
    ["unsupported", () => made("rules.txt", "Towels cost $3 each.")],
    ["damaged", () => fixture("damaged.pdf")],
    ["damaged", () => made("not-word.docx", "Towels cost $3 each.")],
    ["damaged", () => made("binary.md", Buffer.from([0x23, 0x00, 0xff, 0xfe]))],
    ["locked", () => fixture("locked.pdf")],
    ["locked", () => made("locked.docx", Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.alloc(504), Buffer.from("EncryptedPackage", "utf16le")]))],
    ["empty", () => made("nothing.md", "")],
    ["empty", () => made("spaces.md", " \n\n ")],
    ["empty", () => fixture("blank.pdf")],
    ["pictures", () => fixture("picture.pdf")],
    ["pictures", () => fixture("picture.docx")],
    ["pictures", () => made("picture.html", '<body><img src="rules.png"></body>')],
    ["pictures", () => made("picture.md", "![](rules.png)\n")],
    ["pictures", () => made("picture-tag.md", '<img src="rules.png">\n')],
    ["pictures", () => made("picture-reference.md", "![][rules]\n\n[rules]: rules.png\n")],
  ])("says a file is %s", async (reason, file) => {
    expect(await documentText(file())).toMatchObject({ reason });
  });

  it("opens a file in a process of its own, and stops one built to take forever", async () => {
    for (const file of [raw("halden-goods/2026-11-20/privacy-policy.pdf"), fixture("locker-rules.docx"), fixture("locked.pdf")]) expect(await documentTextApart(file)).toEqual(await documentText(file));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await documentTextApart(made("slow.md", "<img ".repeat(400_000)), 1_000)).toEqual({ reason: "damaged", picturePages: [] });
    expect(quiet.mock.calls.flat().join()).not.toContain("slow");
    quiet.mockRestore();
  }, 20_000);

  it("takes a document at the limit and refuses a longer one", async () => {
    const terms = readFileSync(raw("halden-goods/2026-11-20/terms-of-service.md"), "utf8");
    const long = terms.repeat(Math.ceil((MAX_DOCUMENT_CHARS * 2) / terms.length));
    expect(await documentText(made("long.md", long))).toMatchObject({ reason: "too-long" });
    expect(await documentText(made("fits.md", "a".repeat(MAX_DOCUMENT_CHARS)))).toMatchObject({ name: "fits.md" });
    expect(await documentText(made("over.md", "a".repeat(MAX_DOCUMENT_CHARS + 1)))).toMatchObject({ reason: "too-long" });
  });
});
