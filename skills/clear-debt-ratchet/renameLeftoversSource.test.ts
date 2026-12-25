// A function rename looks for its old name only in source files of its own language.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listOldNameLines } from "./renameLeftovers.ts";
import { createRepo } from "./renameDebtTestHelper.ts";
import { renamePythonFunction } from "./renamePythonFunction.ts";

test("test_the_typescript_search_skips_text_and_settings_files", () => {
    const repo = createRepo({ "README.md": "getValue\n", "a.json": "getValue\n", "a.sh": "getValue\n", "a.py": "getValue\n" });
    assert.deepEqual(listOldNameLines(repo, "getValue"), []);
});

test("test_the_typescript_search_reads_each_script_file_type", () => {
    const repo = createRepo({ "a.cjs": "getValue\n", "a.cts": "getValue\n", "a.js": "getValue\n", "a.jsx": "getValue\n", "a.mjs": "getValue\n", "a.mts": "getValue\n", "a.ts": "getValue\n", "a.tsx": "getValue\n" });
    assert.deepEqual(listOldNameLines(repo, "getValue").sort(), ["leftover: a.cjs:1: getValue", "leftover: a.cts:1: getValue", "leftover: a.js:1: getValue", "leftover: a.jsx:1: getValue", "leftover: a.mjs:1: getValue", "leftover: a.mts:1: getValue", "leftover: a.ts:1: getValue", "leftover: a.tsx:1: getValue"]);
});

test("test_a_python_function_rename_lists_no_line_of_another_file_type", { timeout: 120000 }, () => {
    // the rename now changes "a.get_value" in a string, so the line that stays has no prefix
    // const repo = createRepo({ "a.py": "def get_value():\n    return 1\n", "README.md": "get_value\n", "a.ts": "get_value\n", "a.toml": "get_value\n", "b.py": "code = \"a.get_value()\"\n" });
    const repo = createRepo({ "a.py": "def get_value():\n    return 1\n", "README.md": "get_value\n", "a.ts": "get_value\n", "a.toml": "get_value\n", "b.py": "code = \"get_value()\"\n" });
    const report = renamePythonFunction(repo, `${repo}/a.py`, "get_value", "getValue");
    // assert.deepEqual(report.leftoverLines, ["leftover: b.py:1: code = \"a.get_value()\""]);
    assert.deepEqual(report.leftoverLines, ["leftover: b.py:1: code = \"get_value()\""]);
});
