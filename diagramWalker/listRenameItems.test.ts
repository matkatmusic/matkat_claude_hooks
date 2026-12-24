import { strict as assert } from "node:assert";
import { test } from "bun:test";
import { join } from "node:path";
import { buildBadNameLog, createDebtRepo } from "./listBadNamesTestHelpers.ts";
import { listRenameItemLines } from "./listRenameItems.ts";

test("test_typescript_function_with_no_verb_gives_one_line_with_path_and_old_name", () => {
    // A repo holds one TypeScript function with no verb.
    const repo = createDebtRepo("a.ts", "function priceTotal() {}\n");
    const log = buildBadNameLog("a.ts", [{ line: 1, column: 10, message: "Function names need a verb" }]);
    // The list holds one line with the path and the old name.
    const lines = listRenameItemLines(log, repo);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /a\.ts:1: .*priceTotal/);
});

test("test_python_function_with_no_verb_gives_one_line_with_path_and_old_name", () => {
    // A repo holds one Python function with no verb. The column is the first letter of the name.
    const repo = createDebtRepo("a.py", "def price_total():\n    return 1\n");
    const log = buildBadNameLog("a.py", [{ line: 1, column: 5, message: "Function names need a verb" }]);
    // The list holds one line with the path and the old name.
    const lines = listRenameItemLines(log, repo);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /a\.py:1: .*price_total/);
});

test("test_file_name_layer_log_gives_one_line_with_the_path", () => {
    // A file name log holds one badly named file.
    const repo = createDebtRepo("Bad_name.ts", "export const value = 1;\n");
    const path = join(repo, "Bad_name.ts");
    const message = "The filename \"Bad_name.ts\" does not match the \"CAMEL_CASE\" pattern";
    const log = { ...buildBadNameLog(path, [{ line: 1, column: 1, message }]), isFileNameLayer: true };
    // The list holds one line with the path.
    const lines = listRenameItemLines(log, repo);
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(path));
});

test("test_log_with_only_other_debt_gives_no_line", () => {
    // A log holds only a long function message.
    const repo = createDebtRepo("a.ts", "function getTotal() {}\n");
    const message = "Function 'getTotal' has too many lines (99). Maximum allowed is 30.";
    const log = buildBadNameLog("a.ts", [{ line: 1, column: 1, message }]);
    // No name pick can fix it.
    assert.deepEqual(listRenameItemLines(log, repo), []);
});
