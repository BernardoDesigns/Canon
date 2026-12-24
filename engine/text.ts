import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseHtml } from "node-html-parser";

export type Format = "md" | "html" | "pdf" | "docx";

export function formatOf(file: string): Format | null {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".md" || ext === ".markdown") return "md";
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".pdf") return "pdf";
  if (ext === ".docx") return "docx";
  return null;
}

/**
 * The comparison form used everywhere a quote is checked against a source:
 * Unicode NFKC, curly quotes straightened, whitespace collapsed.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A model sometimes ends its escalation reason with an extra closing brace, inside
 * the JSON string, so strict parsing keeps it. Drops those braces and logs each time
 * (`where` says which answer; the reason itself isn't logged). Text whose braces
 * balance is unchanged. Never use this on a quote.
 */
export function trimStrayBraces(reason: string, where: string, log: (line: string) => void = console.warn): string {
  const count = (s: string, brace: string) => s.split(brace).length - 1;
  let out = reason;
  while (out.trimEnd().endsWith("}") && count(out, "}") > count(out, "{")) out = out.trimEnd().slice(0, -1).trimEnd();
  if (out !== reason) log(`Trimmed "${reason.slice(out.length).trim()}" from the end of a model's escalation reason (${where})`);
  return out;
}

/** Markdown to plain words: drops emphasis markers, list bullets and heading hashes, keeps the words in order. */
export function markdownToText(md: string): string {
  return md
    .split("\n")
    .map((line) => line.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*(?:[-*+]|\d+\.)\s+/, ""))
    .join("\n")
    .replace(/\*\*|__/g, "");
}

/** HTML to plain words. Hidden elements are kept on purpose: lint needs to see what a crawler or model would see. */
export function htmlToText(html: string): string {
  const root = parseHtml(html, { blockTextElements: { script: false, style: false } });
  const body = root.querySelector("body") ?? root;
  return body.structuredText;
}

/** Stands where hidden words were, so nothing that spans them reads as one sentence. */
const HIDDEN = "\uFFFC";
/** A hidden full sentence leaves its period, so the visible one after it still starts a sentence. */
const mask = (words: string) => (/[.!?]\s*$/.test(words) ? `${HIDDEN}.` : HIDDEN);
const HIDDEN_TAGS = "del, s, strike, template, noscript, [hidden]";
const HIDDEN_STYLE = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)|(?:opacity|font-size)\s*:\s*0*\.?0+(?![\d.])|text-decoration(?:-line)?\s*:[^;]*line-through)/i;

/**
 * A web page with the words nobody sees on it, or sees crossed out, taken out. Null when it has none. It reads the page's
 * own markup, not its style sheets or scripts.
 */
export function shownHtml(html: string): string | null {
  const root = parseHtml(html, { blockTextElements: { script: false, style: false } });
  const hidden = [...root.querySelectorAll(HIDDEN_TAGS), ...root.querySelectorAll("[style]").filter((e) => HIDDEN_STYLE.test(e.getAttribute("style") ?? ""))];
  for (const e of hidden) e.set_content(mask(e.text));
  return hidden.length ? root.toString() : null;
}

/** The same for a Markdown file: words between ~~ marks, in a comment, or hidden by a tag. Null when it has none. */
export function shownMarkdown(md: string): string | null {
  const source = (shownHtml(md) ?? md).replace(/<!--[\s\S]*?-->/g, HIDDEN);
  // A row of three or more marks a block of code. Two cross out what is between them, within one paragraph.
  const shown = source.split(/(\n\s*\n)/).map((block) => {
    const parts = block.replace(/~{3,}/g, "").split("~~");
    return parts.length < 3 ? block : parts.map((p, i) => (i % 2 === 0 ? p : i < parts.length - 1 ? mask(p) : `~~${p}`)).join("");
  });
  return shown.join("") === md ? null : shown.join("");
}

/** Whether Word's formatting crosses the words out or hides them. Undefined when it doesn't say. */
function wordHides(formatting: string): boolean | undefined {
  const marks = [...formatting.matchAll(/<w:(?:strike|dstrike|vanish)(?:\s+w:val="([^"]*)")?\s*\/?>/g)];
  return marks.length ? marks.some((m) => !/^(?:0|false|off)$/.test(m[1] ?? "")) : undefined;
}

/** The styles of a Word file that hide their words, with the ones built on them. */
function hidingStyles(xml: string): Set<string> {
  const styles = new Map<string, { hides: boolean | undefined; base: string | undefined }>();
  for (const part of xml.split(/<w:style(?=\s)/).slice(1)) {
    const id = /w:styleId="([^"]*)"/.exec(part)?.[1];
    if (id) styles.set(id, { hides: wordHides(part.split("</w:style>")[0]!), base: /<w:basedOn\s+w:val="([^"]*)"/.exec(part)?.[1] });
  }
  const hides = (id: string | undefined, seen = new Set<string>()): boolean => {
    const style = id === undefined || seen.has(id) ? undefined : styles.get(id);
    return style ? (style.hides ?? hides(style.base, seen.add(id!))) : false;
  };
  return new Set([...styles.keys()].filter((id) => hides(id)));
}

/** The words of a Word file without the ones it hides or crosses out, by hand or by a style. Null when it has none. */
export async function shownDocx(bytes: Buffer): Promise<string | null> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(bytes);
  const main = Object.keys(zip.files).filter((name) => /^word\/document\d*\.xml$/.test(name));
  const hiding = hidingStyles((await zip.file("word/styles.xml")?.async("string")) ?? "");
  let found = false;
  for (const name of main) {
    const xml = await zip.file(name)!.async("string");
    // Read tag by tag: a text box puts whole paragraphs inside a run.
    const paragraphs: boolean[] = [];
    const runs: boolean[] = [];
    let at = 0;
    let out = "";
    for (const tag of xml.matchAll(/<w:(p|r|pPr|rPr|t)(?:\s[^>]*)?(?<!\/)>|<\/w:(p|r)>/g)) {
      const [whole, open, close] = tag;
      const start = tag.index + whole.length;
      if (start <= at) continue;
      if (open === "p") paragraphs.push(false);
      else if (open === "r") runs.push(paragraphs.at(-1) ?? false);
      else if (close === "p") paragraphs.pop();
      else if (close === "r") runs.pop();
      else {
        const end = xml.indexOf(`</w:${open}>`, start);
        if (end < 0) continue;
        // Formatting that was changed with tracking on also says what it was before. Only today's counts.
        const inside = xml.slice(start, end).split(/<w:[pr]PrChange\b/)[0]!;
        const style = new RegExp(`<w:${open === "pPr" ? "p" : "r"}Style\\s+w:val="([^"]*)"`).exec(inside)?.[1];
        if (open === "pPr" && paragraphs.length) paragraphs[paragraphs.length - 1] = hiding.has(style ?? "");
        else if (open === "rPr" && runs.length) runs[runs.length - 1] = wordHides(inside) ?? (hiding.has(style ?? "") || runs.at(-1)!);
        else if (open === "t" && runs.at(-1) && inside.trim()) {
          found = true;
          out += xml.slice(at, start) + mask(inside);
          at = end;
          continue;
        }
        if (open === "t") continue;
        // The paragraph's own mark can be crossed out too. That says nothing about its words.
        out += xml.slice(at, end);
        at = end;
      }
    }
    zip.file(name, out + xml.slice(at));
  }
  if (!found) return null;
  const { extractRawText } = await import("mammoth");
  return (await extractRawText({ buffer: await zip.generateAsync({ type: "nodebuffer" }) })).value;
}

export interface PdfPage {
  text: string;
  /** Holds a picture and no words, so whatever it says can't be read. */
  picture: boolean;
}

/** Whether there is anything to read: one letter or digit is enough. */
export const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** A PDF's text, page by page. */
export async function pdfPages(bytes: Uint8Array): Promise<PdfPage[]> {
  const { extractText: pdfText, getDocumentProxy, getResolvedPDFJS } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await pdfText(pdf, { mergePages: false });
  const { OPS } = await getResolvedPDFJS();
  const paintsImage = new Set(Object.entries(OPS).flatMap(([name, op]) => (/^paint(Inline)?Image/.test(name) ? [op] : [])));
  return Promise.all(
    text.map(async (words, i) => {
      if (hasWords(words)) return { text: words, picture: false };
      const { fnArray } = await (await pdf.getPage(i + 1)).getOperatorList();
      return { text: "", picture: fnArray.some((op) => paintsImage.has(op)) };
    }),
  );
}

export async function extractText(file: string): Promise<string> {
  const format = formatOf(file);
  switch (format) {
    case "md":
      return markdownToText(await readFile(file, "utf8"));
    case "html":
      return htmlToText(await readFile(file, "utf8"));
    case "pdf": {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(await readFile(file)));
      const { text } = await pdfText(pdf, { mergePages: true });
      return text;
    }
    case "docx": {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ path: file });
      return value;
    }
    default:
      throw new Error(`Unsupported source format: ${file}`);
  }
}
