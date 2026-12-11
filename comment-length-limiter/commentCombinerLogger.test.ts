// PostToolUse logger hook: records the edited file path in the session state. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createFileWith, createStateDirectory, executeScript } from "./commentCombinerLoggerTestHelpers.ts";

test("an edited file path is recorded once in the session state", () => {
    const path = createFileWith("const x = 1;");
    const stateDirectory = createStateDirectory();
    executeScript({ file_path: path }, stateDirectory);
    executeScript({ file_path: path }, stateDirectory);
    const state = JSON.parse(readFileSync(join(stateDirectory, "post-session.json"), "utf8"));
    let timesRecorded = 0;
    for (const recorded of state.editedFiles) {
        if (recorded === path)
            timesRecorded++;
    }
    assert.equal(timesRecorded, 1);
});

test("an edit is recorded well inside the dispatcher's 60 second timeout", () => {
    const path = createFileWith("const x = 1;");
    const start = performance.now();
    executeScript({ file_path: path }, createStateDirectory());
    const elapsedMs = performance.now() - start;
    assert.ok(elapsedMs < 10_000, `hook took ${elapsedMs}ms`);
});

test("missing path or notebook edit: the logger stays silent", () => {
    const stateDirectory = createStateDirectory();
    assert.equal(executeScript({ notebook_path: "/nope/x.ipynb" }, stateDirectory), "");
    assert.equal(executeScript({ file_path: "/definitely/not/here.ts" }, stateDirectory), "");
});
