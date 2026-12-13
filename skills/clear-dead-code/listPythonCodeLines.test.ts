#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { countPythonMessages } from "../../debt-ratchet/debtPython.ts";
import type { LineKind } from "./commentLineKinds.ts";
import { listPythonCodeLines, listPythonRuns } from "./listPythonCodeLines.ts";

test("test_python_files_of_the_dead_code_folder_have_no_debt", () => {
    // for each .py file of the folder, countPythonMessages
    const messages: string[] = [];
    for (const entry of readdirSync(import.meta.dirname, { withFileTypes: true })) {
        const isPythonFile = entry.name.endsWith(".py");
        if (!isPythonFile)
            continue;
        for (const found of countPythonMessages(resolve(import.meta.dirname, entry.name), import.meta.dirname).eslintMessages)
            messages.push(`${entry.name}:${found.line} ${found.message}`);
    }
    // expect count 0, test files included
    assert.deepEqual(messages, []);
});

test("lists each row of text comment lines as one run", () => {
    const kinds: LineKind[] = ["prose", "prose", "other", "splitter", "prose", "other"];
    assert.deepEqual(listPythonRuns(kinds), [[0, 1], [4]]);
});

test("lists the lines of the runs that are Python code", () => {
    assert.deepEqual(listPythonCodeLines("x = 1\n# print(x)\n# see below\n", [[1, 2]]), [1]);
});
