#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LineKind } from "./commentLineKinds.ts";
import { hidePythonScriptBlocks } from "./pythonScriptBlocks.ts";

test("hides the lines of a script block and no other line", () => {
    const lines = ["# /// script", "# x = 1", "# ///", "# y = 2"];
    const kinds: LineKind[] = ["code", "code", "code", "code"];
    hidePythonScriptBlocks(lines, kinds);
    assert.deepEqual(kinds, ["other", "other", "other", "code"]);
});

test("ends a script block with no end mark at the first code line", () => {
    const lines = ["# /// script", "keep()", "# y = 2"];
    const kinds: LineKind[] = ["code", "other", "code"];
    hidePythonScriptBlocks(lines, kinds);
    assert.deepEqual(kinds, ["other", "other", "code"]);
});
