// The tests phase prompt of a test file names the one helper file that its helper can add.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listTestFileMessages } from "./debtPhases.ts";
import { formatOutsideFileLines } from "./formatExportedValueSection.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

test("test_two_test_files_in_one_folder_get_two_helper_files", () => {
    const eslintMessages = [{ line: 1, column: 1, message: listTestFileMessages()[0], text: "x" }];
    const facts = { eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    // Two test files, one folder.
    const linesOfA = formatOutsideFileLines({ ...facts, sourcePath: "/p/a.test.ts" } as unknown as FixFacts).join("\n");
    const linesOfB = formatOutsideFileLines({ ...facts, sourcePath: "/p/b.test.ts" } as unknown as FixFacts).join("\n");
    // Each one gets the helper file of its own name.
    assert.ok(linesOfA.includes("/p/aTestHelpers.ts"));
    assert.ok(linesOfB.includes("/p/bTestHelpers.ts"));
    assert.ok(!linesOfA.includes("/p/bTestHelpers.ts"));
});

test("test_a_test_file_and_a_spec_file_of_one_name_get_two_helper_files", () => {
    const eslintMessages = [{ line: 1, column: 1, message: listTestFileMessages()[1], text: "x" }];
    const facts = { eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    const lines = formatOutsideFileLines({ ...facts, sourcePath: "/p/a.spec.ts" } as unknown as FixFacts).join("\n");
    assert.ok(lines.includes("/p/aSpecHelpers.ts"));
    assert.ok(!lines.includes("/p/aTestHelpers.ts"));
});

test("test_a_long_function_in_a_typescript_test_file_gets_a_helper_file", () => {
    const eslintMessages = [{ line: 1, column: 1, message: "Function 'runAll' has too many lines (30). Maximum allowed is 15.", text: "x" }];
    const facts = { sourcePath: "/p/a.test.ts", eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    const lines = formatOutsideFileLines(facts as unknown as FixFacts).join("\n");
    assert.ok(lines.includes("/p/aTestHelpers.ts:"));
});

test("test_a_long_function_in_a_python_test_file_gets_a_helper_file", () => {
    const eslintMessages = [{ line: 1, column: 1, message: "Function 'run_all' has too many lines (30). Maximum allowed is 15.", text: "x" }];
    const facts = { sourcePath: "/p/test_orderTotals.py", eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    const lines = formatOutsideFileLines(facts as unknown as FixFacts).join("\n");
    assert.ok(lines.includes("/p/orderTotalsTestHelpers.py:"));
});

test("test_a_long_function_in_a_file_that_is_no_test_file_gets_no_helper_file", () => {
    const eslintMessages = [{ line: 1, column: 1, message: "Function 'runAll' has too many lines (30). Maximum allowed is 15.", text: "x" }];
    const facts = { sourcePath: "/p/a.ts", eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    assert.deepEqual(formatOutsideFileLines(facts as unknown as FixFacts), []);
});

test("test_a_file_without_test_file_form_debt_gets_no_helper_file", () => {
    const eslintMessages = [{ line: 1, column: 1, message: "Unexpected any.", text: "x" }];
    const facts = { sourcePath: "/p/a.test.ts", eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    assert.deepEqual(formatOutsideFileLines(facts as unknown as FixFacts), []);
});
