// The tests phase prompt of a Python test file names a Python helper file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listTestFileMessages } from "./debtPhases.ts";
import { formatTestHelperLines } from "./formatTestHelperLine.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

test("test_a_python_test_file_gets_a_python_helper_path", () => {
    // test_orderTotals.py gives orderTotalsTestHelpers.py
    const eslintMessages = [{ line: 1, column: 1, message: listTestFileMessages()[2], text: "x" }];
    const facts = { sourcePath: "/p/test_orderTotals.py", eslintMessages };
    const lines = formatTestHelperLines(facts as unknown as FixFacts).join("\n");
    assert.ok(lines.includes("/p/orderTotalsTestHelpers.py:"));
});

test("test_a_python_test_file_helper_line_names_the_python_mark", () => {
    // the line says # test-helpers
    const eslintMessages = [{ line: 1, column: 1, message: listTestFileMessages()[2], text: "x" }];
    const facts = { sourcePath: "/p/test_orderTotals.py", eslintMessages };
    const lines = formatTestHelperLines(facts as unknown as FixFacts).join("\n");
    assert.ok(lines.includes("# test-helpers"));
});
