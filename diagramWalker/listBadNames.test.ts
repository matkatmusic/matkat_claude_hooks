import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listBadNameLines } from "./listBadNames.ts";
import { buildBadNameLog, createDebtRepo, executeListBadNamesProgram } from "./listBadNamesTestHelpers.ts";

test("test_bad_name_lines_keep_only_the_function_name_messages_and_hold_the_path_and_the_name", () => {
    const repo = createDebtRepo("a.ts", "export function priceTotal(): number {\n    return 1;\n}\n");
    const messages = [
        { line: 1, column: 17, message: "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder." },
        { line: 2, column: 5, message: "Pass a named function, not an inline one." },
    ];
    const lines = listBadNameLines(buildBadNameLog("a.ts", messages), repo);
    assert.deepEqual(lines, ["a.ts:1: Function names need a verb: priceTotal"]);
});

test("test_bad_name_lines_are_empty_for_a_log_with_no_function_name_message", () => {
    const repo = createDebtRepo("a.ts", "export const value = 1;\n");
    const messages = [{ line: 1, column: 1, message: "Pass a named function, not an inline one." }];
    assert.deepEqual(listBadNameLines(buildBadNameLog("a.ts", messages), repo), []);
});

// Off: the line now holds the line of the definition, which a name pick needs.
// test("test_bad_name_lines_are_the_same_when_the_function_moves_to_another_line", () => {
//     // The same function is on line 1 in one file, and on line 3 in another.
//     const message = "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
//     const topRepo = createDebtRepo("a.ts", "function priceTotal() {}\n");
//     const lowerRepo = createDebtRepo("a.ts", "\n\nfunction priceTotal() {}\n");
//     const topLines = listBadNameLines(buildBadNameLog("a.ts", [{ line: 1, column: 10, message }]), topRepo);
//     const lowerLines = listBadNameLines(buildBadNameLog("a.ts", [{ line: 3, column: 10, message }]), lowerRepo);
//     assert.deepEqual(lowerLines, topLines);
// });

test("test_bad_name_lines_differ_for_two_functions_with_the_same_name_in_one_file", () => {
    const message = "Function names need a verb from FUNCTION_VERBS in the eslint.config.js of the debt-ratchet folder.";
    const repo = createDebtRepo("a.ts", "function priceTotal() {}\nfunction priceTotal() {}\n");
    const messages = [{ line: 1, column: 10, message }, { line: 2, column: 10, message }];
    const lines = listBadNameLines(buildBadNameLog("a.ts", messages), repo);
    assert.deepEqual(lines, ["a.ts:1: Function names need a verb: priceTotal", "a.ts:2: Function names need a verb: priceTotal"]);
});

test("test_list_bad_names_program_prints_a_function_name_with_no_verb_of_a_real_repo", () => {
    const repo = createDebtRepo("a.ts", "export function priceTotal(): number {\n    return 1;\n}\n");
    const run = executeListBadNamesProgram(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /a\.ts:1: Function names need a verb: priceTotal\n/);
});

test("test_list_bad_names_program_prints_nothing_for_a_function_name_with_a_verb", () => {
    const repo = createDebtRepo("a.ts", "export function getTotal(): number {\n    return 1;\n}\n");
    const run = executeListBadNamesProgram(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});
