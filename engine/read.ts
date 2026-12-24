import { readFile } from "node:fs/promises";
import path from "node:path";
import { MAX_DOCUMENT_CHARS } from "./models/config.ts";
import { extractText, formatOf, hasWords, htmlToText, markdownToText, pdfPages } from "./text.ts";

/** Reads one document a person adds (Phase 3b). This is its first step, for free: the document's text, or why there is none. */

/** Why a file can't be sent to the model. Finding out is free. */
export type FileReason = "unsupported" | "damaged" | "locked" | "empty" | "pictures" | "too-long";
export interface DocumentText {
  /** The file's name, for the model and the stand-in. */
  name: string;
  text: string;
  /** Pages of a PDF that hold a picture and no words, counted from 1. */
  picturePages: number[];
}

/** The start of an Office file saved with a password: a container that names its encrypted part. */
const OLE = Buffer.from("d0cf11e0a1b11ae1", "hex");
const ENCRYPTED = Buffer.from("EncryptedPackage", "utf16le");

/** A picture in a web page or Markdown file, with its address. A Markdown file can hold either kind. */
const PICTURE = /<(?:img|svg|picture)\b[^>]*>|!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])?|^\[[^\]]+\]:.*$/gim;

/**
 * The words of a Markdown or web page file with a blank line between blocks: paragraphs, headings, list items and whole
 * table rows. A line that only wraps is joined, so an edge between blocks is always a real one. The words match lint's.
 */
function markdownBlocks(source: string): string {
  const alone = /^\s*(?:#{1,6}\s|\||[-*+]\s|\d+[.)]\s|>)/;
  const ends = /^\s*(?:#{1,6}\s|\|)|(?: {2}|\\)$/;
  const lines = source.split(/\r?\n/);
  const blocks = lines.map((line, i) => (i && line.trim() && lines[i - 1]!.trim() && !alone.test(line) && !ends.test(lines[i - 1]!) ? " " : "\n\n") + markdownToText(line));
  return blocks.join("");
}
const htmlBlocks = (source: string) => htmlToText(source.replace(/\s+/g, " ").replace(/<br\b[^>]*> ?(?=\p{Ll})/giu, " ").replace(/<\/?t[dh]\b[^>]*>/gi, " ")).replace(/\n+/g, "\n\n");

/** A file's text, or why Canon can't use it. Never calls the model. */
export async function documentText(file: string): Promise<DocumentText | { reason: FileReason; picturePages: number[] }> {
  const format = formatOf(file);
  const none = (reason: FileReason, picturePages: number[] = []) => ({ reason, picturePages });
  if (!format) return none("unsupported");
  const bytes = await readFile(file);
  if (!bytes.length) return none("empty");
  let text: string;
  let picturePages: number[] = [];
  let pictures = false;
  try {
    if (format === "pdf") {
      const pages = await pdfPages(new Uint8Array(bytes));
      // One line break, so a sentence that runs over the page stays one sentence.
      text = pages.map((p) => p.text).join("\n");
      picturePages = pages.flatMap((p, i) => (p.picture ? [i + 1] : []));
      pictures = picturePages.length > 0;
    } else if (format === "docx") {
      if (bytes.subarray(0, OLE.length).equals(OLE)) return none(bytes.includes(ENCRYPTED) ? "locked" : "damaged");
      text = (await extractText(file)).replace(/\n+/g, "\n\n");
      if (!hasWords(text)) pictures = /<img\b/.test((await (await import("mammoth")).convertToHtml({ path: file })).value);
    } else {
      // Bytes that aren't text would reach the model as nonsense.
      const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (source.includes("\0")) return none("damaged");
      text = format === "md" ? markdownBlocks(source) : htmlBlocks(source);
      const words = text.replace(PICTURE, "");
      pictures = words !== text || /<(img|svg|picture)\b/i.test(source);
      if (!hasWords(words)) text = "";
    }
  } catch (e) {
    return none(e instanceof Error && e.name === "PasswordException" ? "locked" : "damaged");
  }
  if (!hasWords(text)) return none(pictures ? "pictures" : "empty", picturePages);
  text = text.replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return text.length > MAX_DOCUMENT_CHARS ? none("too-long", picturePages) : { name: path.basename(file), text, picturePages };
}
