// PostToolUse combiner hook: rewrites the edited file in place and reports it. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createFileWith, executeScript } from "./commentCombinerTestHelpers.ts";

test("long wrapped comment: rewrites the file without blocking; the Stop hook owns the rewrite ask", () => {
    const path = createFileWith(["// A wrapped comment that runs well past the twenty word cap once it",
        "// has been joined back together into one single long line of prose here.",
        "const x = 1;"].join("\n"));
    const out = JSON.parse(executeScript({ file_path: path }));
    assert.equal(out.decision, undefined);
    const payload = JSON.parse(out.hookSpecificOutput.additionalContext);
    assert.deepEqual(payload.rewritten, [{ file: path, lines: [1] }]);
    assert.equal(payload.instruction, undefined);
    assert.equal(readFileSync(path, "utf8").split("\n").length, 2);
});

test("short wrapped comment: reports the rewrite without blocking", () => {
    const path = createFileWith(["// a wrapped", "// short note", "const x = 1;"].join("\n"));
    const out = JSON.parse(executeScript({ file_path: path }));
    assert.equal(out.decision, undefined);
    assert.equal(out.hookSpecificOutput.hookEventName, "PostToolUse");
    const payload = JSON.parse(out.hookSpecificOutput.additionalContext);
    assert.deepEqual(payload.rewritten, [{ file: path, lines: [1] }]);
    assert.equal(payload.files, undefined);
    assert.equal(readFileSync(path, "utf8"), "// a wrapped short note\nconst x = 1;");
});

test("commented-out code and already-flat files stay silent", () => {
    const source = ["// const a = 1;", "// const b = 2;", "// a lone flat comment"].join("\n");
    const path = createFileWith(source);
    assert.equal(executeScript({ file_path: path }), "");
    assert.equal(readFileSync(path, "utf8"), source);
});

test("missing path or notebook edit: silent", () => {
    assert.equal(executeScript({ notebook_path: "/nope/x.ipynb" }), "");
    assert.equal(executeScript({ file_path: "/definitely/not/here.ts" }), "");
});
