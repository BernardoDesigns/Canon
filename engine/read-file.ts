import { documentText } from "./read.ts";

/** Reads one file's text and prints it. Run in a process of its own by `documentTextApart`. */
process.stdout.write(JSON.stringify(await documentText(process.argv[2]!)));
