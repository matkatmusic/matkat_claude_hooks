#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spyOn } from "bun:test";
import { join } from "node:path";
import { writePythonSample } from "./debtPythonFixTestHelpers.ts";
import { listParsedFiles } from "./listParsedFiles.ts";

test("test_a_python_file_that_does_not_parse_is_left_out", () => {
    // a.py is good, b.py holds def getBroken(, c.ts is any file
    const good = writePythonSample("a.py", "x = 1\n");
    const broken = writePythonSample("b.py", "def getBroken(\n");
    const otherPath = join(good.folder, "c.ts");
    // listParsedFiles gives a.py and c.ts
    assert.deepEqual(listParsedFiles([good.filePath, broken.filePath, otherPath]), [good.filePath, otherPath]);
});

test("test_a_skipped_python_file_is_named", () => {
    // mock console.log
    const logSpy = spyOn(console, "log");
    const broken = writePythonSample("b.py", "def getBroken(\n");
    listParsedFiles([broken.filePath]);
    const printedLines = logSpy.mock.calls.join("\n");
    logSpy.mockRestore();
    // expect one line that starts with `left for you:` and holds the path of b.py
    assert.equal(printedLines, `left for you: ${broken.filePath} does not parse. It was skipped.`);
});
