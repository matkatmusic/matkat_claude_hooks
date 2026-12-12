#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LineKind } from "./commentLineKinds.ts";
import { listPythonCodeLines, listPythonRuns } from "./listPythonCodeLines.ts";

test("lists each row of text comment lines as one run", () => {
    const kinds: LineKind[] = ["prose", "prose", "other", "splitter", "prose", "other"];
    assert.deepEqual(listPythonRuns(kinds), [[0, 1], [4]]);
});

test("lists the lines of the runs that are Python code", () => {
    assert.deepEqual(listPythonCodeLines("x = 1\n# print(x)\n# see below\n", [[1, 2]]), [1]);
});
