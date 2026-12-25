import { strict as assert } from "node:assert";
import { test } from "bun:test";
import { join } from "node:path";
import { buildBadNameLog, createDebtRepo } from "./listBadNamesTestHelpers.ts";
import { listRenameItemLines } from "./listRenameItems.ts";
import { buildSameNameMessage } from "./listRenameItemsTestHelpers.ts";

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

test("test_python_same_name_message_gives_one_line_with_the_name_and_the_other_place", () => {
    // A Python function has the name of another function. The column is 1, as in the real log.
    const repo = createDebtRepo("a.py", "def getTotal():\n    return 1\n");
    const log = buildBadNameLog("a.py", [{ line: 1, column: 1, message: buildSameNameMessage("getTotal", "b.py:51 and 2 more") }]);
    // The line holds the path, the line, the name and the other place.
    assert.deepEqual(listRenameItemLines(log, repo), ["a.py:1: Two functions have the name: getTotal. The other is at b.py:51 and 2 more."]);
});

test("test_typescript_same_name_message_gives_one_line", () => {
    // A TypeScript function has the name of another function.
    const repo = createDebtRepo("a.ts", "export function getTotal() {}\n");
    const log = buildBadNameLog("a.ts", [{ line: 1, column: 1, message: buildSameNameMessage("getTotal", "b.ts:3") }]);
    // The list holds the same line form as for Python.
    assert.deepEqual(listRenameItemLines(log, repo), ["a.ts:1: Two functions have the name: getTotal. The other is at b.ts:3."]);
});

test("test_two_same_name_messages_in_one_file_give_two_lines", () => {
    // Two functions of one file each have a twin.
    const repo = createDebtRepo("a.py", "def getA():\n    return 1\ndef getB():\n    return 2\n");
    const log = buildBadNameLog("a.py", [
        { line: 1, column: 1, message: buildSameNameMessage("getA", "b.py:1") },
        { line: 3, column: 1, message: buildSameNameMessage("getB", "b.py:3") },
    ]);
    // One line for each function.
    assert.equal(listRenameItemLines(log, repo).length, 2);
});

test("test_function_with_a_verb_message_and_a_same_name_message_gives_only_the_same_name_line", () => {
    // One function has both messages on one line.
    const repo = createDebtRepo("a.py", "def price_total():\n    return 1\n");
    const log = buildBadNameLog("a.py", [
        { line: 1, column: 5, message: "Function names need a verb" },
        { line: 1, column: 1, message: buildSameNameMessage("price_total", "b.py:1") },
    ]);
    // Two picks for one function make a refused pick, so the list holds one line.
    assert.deepEqual(listRenameItemLines(log, repo), ["a.py:1: Two functions have the name: price_total. The other is at b.py:1."]);
});

test("test_stale_twin_exception_message_gives_no_line", () => {
    // The exceptions file of the repo has an entry that names no function.
    const repo = createDebtRepo("twinExceptions.json", "[]\n");
    const message = "Stale twinExceptions.json entry: no function `getTotal` at a.py:1. Correct or remove the entry.";
    const log = buildBadNameLog("twinExceptions.json", [{ line: 1, column: 1, message }]);
    // No function can get a new name.
    assert.deepEqual(listRenameItemLines(log, repo), []);
});

test("test_log_with_only_other_debt_gives_no_line", () => {
    // A log holds only a long function message.
    const repo = createDebtRepo("a.ts", "function getTotal() {}\n");
    const message = "Function 'getTotal' has too many lines (99). Maximum allowed is 30.";
    const log = buildBadNameLog("a.ts", [{ line: 1, column: 1, message }]);
    // No name pick can fix it.
    assert.deepEqual(listRenameItemLines(log, repo), []);
});
