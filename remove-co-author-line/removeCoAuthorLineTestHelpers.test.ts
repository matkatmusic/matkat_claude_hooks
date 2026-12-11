import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildTrailer, writeMessageFolder } from "./removeCoAuthorLineTestHelpers.ts";

// function test_writeMessageFolderPutsTheLineInTheMessageFile(): void {
//     const folder = writeMessageFolder();
//     assert.equal(readFileSync(`${folder}/message.txt`, "utf8"), `Fix bug\n\n${buildTrailer()}\n`);
// }

// test("writes a message file that holds the line", test_writeMessageFolderPutsTheLineInTheMessageFile);
