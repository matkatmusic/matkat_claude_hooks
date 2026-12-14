// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtKind } from "./debtKinds.ts";
import { filterDebtLog } from "./filterDebtLog.ts";

test("test_filtered_log_keeps_only_the_messages_of_one_kind", () => {
    const long = { line: 3, column: 1, message: "Function 'runAll' has too many lines (30). Maximum allowed is 15." };
    const global = { line: 1, column: 1, message: "No global variables: move the value into a function." };
    const log = { files: { "/r/a.ts": 4 }, total: 4, details: { "/r/a.ts": { eslintLines: [1, 3], eslintMessages: [global, long], longCommentLines: [9], lineCount: 40, missingTest: true } } };
    const filtered = filterDebtLog(log, DebtKind.LongFunction);
    assert.deepEqual(filtered.details["/r/a.ts"], { eslintLines: [3], eslintMessages: [long], longCommentLines: [], lineCount: 40, missingTest: false });
    assert.equal(filtered.files["/r/a.ts"], 1);
    assert.equal(filtered.total, 1);
});

test("test_filtered_log_drops_a_file_with_no_message_of_the_kind", () => {
    const long = { line: 3, column: 1, message: "Function 'runAll' has too many lines (30). Maximum allowed is 15." };
    const log = { files: { "/r/a.ts": 1 }, total: 1, details: { "/r/a.ts": { eslintLines: [3], eslintMessages: [long], longCommentLines: [], lineCount: 40, missingTest: false } } };
    const filtered = filterDebtLog(log, DebtKind.GlobalVariable);
    assert.deepEqual(filtered.files, {});
    assert.deepEqual(filtered.details, {});
    assert.equal(filtered.total, 0);
});

test("test_long_comments_and_the_missing_test_stay_for_other_debt", () => {
    const log = { files: { "/r/a.ts": 2 }, total: 2, details: { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [9], lineCount: 40, missingTest: true } } };
    const filtered = filterDebtLog(log, DebtKind.Other);
    assert.deepEqual(filtered.details, log.details);
    assert.equal(filtered.files["/r/a.ts"], 2);
});

test("test_a_log_from_an_older_report_has_no_message_of_any_kind", () => {
    const log = { files: { "/r/a.ts": 1 }, total: 1, details: { "/r/a.ts": { eslintLines: [3], longCommentLines: [], lineCount: 40, missingTest: false } } };
    assert.deepEqual(filterDebtLog(log, DebtKind.Other).files, {});
});

test("test_exported_functions_to_rename_stay_only_for_function_names", () => {
    const exportedFunctionsToRename = [{ path: "/r/a.ts", functionName: "name" }];
    const log = { files: {}, total: 0, details: {}, exportedFunctionsToRename };
    assert.deepEqual(filterDebtLog(log, DebtKind.FunctionName).exportedFunctionsToRename, exportedFunctionsToRename);
    assert.deepEqual(filterDebtLog(log, DebtKind.LongFunction).exportedFunctionsToRename, []);
});
