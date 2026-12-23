import { test } from "node:test";
import assert from "node:assert/strict";
import { countRunsOfCheck } from "./oneTestRunTestHelpers.ts";

test("test_checkJob_runs_a_failing_python_test_file_one_time", { timeout: 120000 }, () => {
    const testText = 'open("runs.txt", "a").write("x")\n\n\ndef test_one():\n    assert False\n';
    const { runCount, stdout } = countRunsOfCheck({ "test_a.py": testText }, "test_a.py");
    assert.equal(runCount, 1);
    assert.ok(stdout.startsWith("test_a.py: test_one\nTest output:\n"), stdout);
});

test("test_checkJob_runs_a_failing_typescript_test_file_one_time", { timeout: 120000 }, () => {
    const testText = 'import { appendFileSync } from "node:fs";\nimport { test } from "bun:test";\nappendFileSync("runs.txt", "x");\ntest("test_one", () => {\n    throw new Error("red");\n});\n';
    const { runCount, stdout } = countRunsOfCheck({ "a.test.ts": testText }, "a.test.ts");
    assert.equal(runCount, 1);
    assert.ok(stdout.startsWith("a.test.ts: test_one\nTest output:\n"), stdout);
});
