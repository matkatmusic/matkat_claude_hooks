// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildRunDebt, formatDebtKey, isDebtPresent, listLongFileLines } from "./runDebt.ts";

test("test_a_long_file_with_no_other_message_is_debt", () => {
    const log = { files: { "/r/a.ts": 0 }, total: 0, details: { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 200, missingTest: false } } };
    assert.equal(isDebtPresent(buildRunDebt(log, ["/r/a.ts"], [], [], [])), true);
});

test("test_a_long_file_line_names_the_line_count_of_the_log_and_the_limit", () => {
    const log = { files: { "/r/a.ts": 0 }, total: 0, details: { "/r/a.ts": { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 942, missingTest: false } } };
    assert.deepEqual(listLongFileLines(log, ["/r/a.ts"], 150), ["/r/a.ts: 942 lines, the limit is 150"]);
});

test("test_each_source_gives_its_debt_lines_to_its_kind", () => {
    const eslintMessages = [{ line: 3, column: 1, message: "Function 'runAll' has too many lines (30). Maximum allowed is 15." }];
    const log = { files: { "/r/a.ts": 3 }, total: 3, details: { "/r/a.ts": { eslintLines: [3], eslintMessages, longCommentLines: [9], lineCount: 200, missingTest: true } } };
    const typeErrors = [{ tsconfigPath: "/r/tsconfig.json", filePath: "/r/a.ts", line: 4, code: "TS2322", message: "Type mismatch." }];
    const debt = buildRunDebt(log, ["/r/a.ts"], typeErrors, [{ filePath: "/r/b.test.ts", errorText: "/tmp/x" }], [{ filePath: "/r/c.test.ts", line: "/r/c.test.ts: test turned off: c" }]);
    assert.deepEqual(debt.longFunction, ["/r/a.ts: Function 'runAll' has too many lines (30). Maximum allowed is 15."]);
    assert.equal(debt.longFile.length, 1);
    assert.match(debt.longFile[0], /^\/r\/a\.ts: .*200/);
    assert.equal(debt.typeError.length, 2);
    assert.match(debt.typeError[0], /^\/r\/a\.ts: TS2322: /);
    assert.match(debt.typeError[1], /^\/r\/b\.test\.ts: /);
    assert.equal(debt.typeError[1].includes("/tmp/x"), false);
    // a long comment, a missing test and the lost test
    assert.equal(debt.other.length, 3);
});

test("test_a_bad_file_name_of_the_name_layer_counts_one_time", () => {
    const eslintMessages = [{ line: 1, column: 1, message: 'The filename "a-b.ts" does not match the "CAMEL_CASE" pattern' }];
    const log = { files: { "/r/a-b.ts": 1, "/r/c-d.ts": 1 }, total: 2, details: { "/r/a-b.ts": { eslintLines: [1], eslintMessages, longCommentLines: [], lineCount: 2, missingTest: false } }, isFileNameLayer: true };
    const debt = buildRunDebt(log, [], [], [], []);
    assert.equal(debt.fileName.length, 2);
    assert.match(debt.fileName[0], /^\/r\/a-b\.ts: /);
    assert.match(debt.fileName[1], /^\/r\/c-d\.ts: /);
});

test("test_a_line_number_change_gives_the_same_debt_key", () => {
    // line 10 sorts before line 9 as text, so the two lines change places
    const oldMessages = [{ line: 3, column: 1, message: "Name the regex." }, { line: 4, column: 1, message: "Break the chain." }];
    const newMessages = [{ line: 9, column: 1, message: "Name the regex." }, { line: 10, column: 1, message: "Break the chain." }];
    const oldLog = { files: { "/r/a.ts": 2 }, total: 2, details: { "/r/a.ts": { eslintLines: [3, 4], eslintMessages: oldMessages, longCommentLines: [], lineCount: 20, missingTest: false } } };
    const newLog = { files: { "/r/a.ts": 2 }, total: 2, details: { "/r/a.ts": { eslintLines: [9, 10], eslintMessages: newMessages, longCommentLines: [], lineCount: 26, missingTest: false } } };
    assert.equal(formatDebtKey(buildRunDebt(oldLog, [], [], [], [])), formatDebtKey(buildRunDebt(newLog, [], [], [], [])));
});

test("test_a_shorter_long_function_gives_another_debt_key", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.longFunction = ["/r/a.ts: Function 'runAll' has too many lines (60). Maximum allowed is 15."];
    const oldKey = formatDebtKey(debt);
    assert.equal(formatDebtKey(debt), oldKey);
    debt.longFunction = ["/r/a.ts: Function 'runAll' has too many lines (55). Maximum allowed is 15."];
    assert.notEqual(formatDebtKey(debt), oldKey);
});
