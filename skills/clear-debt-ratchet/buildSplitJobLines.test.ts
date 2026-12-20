import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSplitJobLines } from "./buildSplitJobLines.ts";

test("test_the_first_line_names_the_file_and_the_line_limit", () => {
    const lines = buildSplitJobLines("/r/a.ts", "150");
    assert.equal(lines[0].includes("/r/a.ts"), true);
    assert.equal(lines[0].includes("150"), true);
});

test("test_a_python_file_gets_more_lines_than_a_typescript_file", () => {
    const pythonLines = buildSplitJobLines("/r/a.py", "150");
    const typeScriptLines = buildSplitJobLines("/r/a.ts", "150");
    assert.equal(pythonLines.length > typeScriptLines.length, true);
});

test("test_only_the_first_line_changes_with_the_file_name", () => {
    const linesOfA = buildSplitJobLines("/r/a.ts", "150");
    const linesOfB = buildSplitJobLines("/r/b.ts", "150");
    assert.deepEqual(linesOfA.slice(1), linesOfB.slice(1));
});
