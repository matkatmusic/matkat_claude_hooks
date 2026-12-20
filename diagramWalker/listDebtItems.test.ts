import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listDebtItemLines } from "./listDebtItems.ts";
import { createLogOfFiles } from "./listDebtItemsTestHelpers.ts";

test("test_a_file_over_the_limit_with_no_other_debt_gives_one_long_file_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 151 }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.ts: 151 lines, the limit is 150"]);
});

test("test_a_file_at_exactly_the_limit_gives_no_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 150 }]);
    assert.deepEqual(listDebtItemLines(log, 150), []);
});

test("test_a_file_under_the_limit_after_a_split_gives_no_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 40 }]);
    assert.deepEqual(listDebtItemLines(log, 150), []);
});

// test("test_the_long_file_line_is_the_same_text_after_the_file_grows_by_10_lines", () => {
//     const linesBefore = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 151 }]), 150);
//     const linesAfter = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 161 }]), 150);
//     assert.deepEqual(linesAfter, linesBefore);
// });

test("test_the_long_file_line_is_a_different_text_after_the_file_gets_shorter_and_still_too_long", () => {
    const linesBefore = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 942 }]), 150);
    const linesAfter = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 600 }]), 150);
    assert.notDeepEqual(linesAfter, linesBefore);
});

test("test_the_long_file_line_is_the_same_text_when_the_file_has_the_same_line_count_again", () => {
    const linesBefore = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 942 }]), 150);
    const linesAgain = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 942 }]), 150);
    assert.deepEqual(linesAgain, linesBefore);
});

test("test_a_file_over_the_limit_with_other_debt_gives_its_other_lines_and_the_long_file_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 151, missingTest: true }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.ts: 151 lines, the limit is 150", "/r/a.ts: missing test"]);
});

test("test_a_missing_test_file_gives_one_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 10, missingTest: true }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.ts: missing test"]);
});

test("test_a_long_comment_gives_one_line_with_no_line_number", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 10, longCommentLines: [7] }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.ts: long comment"]);
});

test("test_a_rule_message_gives_one_line_with_no_line_number", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 10, messages: [{ line: 3, column: 1, message: "No global variables." }] }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.ts: No global variables."]);
});

test("test_the_lines_are_the_same_when_only_the_line_numbers_shift", () => {
    const messagesAtNine = [{ line: 9, column: 1, message: "No global variables." }];
    const messagesAtThree = [{ line: 3, column: 1, message: "No global variables." }];
    const linesAtNine = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 10, messages: messagesAtNine, longCommentLines: [10] }]), 150);
    const linesAtThree = listDebtItemLines(createLogOfFiles([{ path: "/r/a.ts", lineCount: 10, messages: messagesAtThree, longCommentLines: [4] }]), 150);
    assert.deepEqual(linesAtNine, linesAtThree);
});

test("test_a_python_file_over_the_limit_gives_the_long_file_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.py", lineCount: 856 }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/a.py: 856 lines, the limit is 150"]);
});

test("test_a_test_file_and_a_test_helper_file_over_the_limit_give_long_file_lines", () => {
    const log = createLogOfFiles([{ path: "/r/test_a.py", lineCount: 151 }, { path: "/r/aTestHelpers.ts", lineCount: 151 }]);
    assert.deepEqual(listDebtItemLines(log, 150), ["/r/test_a.py: 151 lines, the limit is 150", "/r/aTestHelpers.ts: 151 lines, the limit is 150"]);
});

test("test_a_log_of_file_name_items_gives_the_name_line_and_no_long_file_line", () => {
    const messages = [{ line: 1, column: 1, message: 'The filename "a_b.ts" does not match the naming rule.' }];
    const log = createLogOfFiles([{ path: "/r/a_b.ts", lineCount: 300, messages }], true);
    assert.deepEqual(listDebtItemLines(log, 150), ['/r/a_b.ts: The filename "a_b.ts" does not match the naming rule.']);
});

test("test_a_log_with_no_debt_gives_no_line", () => {
    const log = createLogOfFiles([{ path: "/r/a.ts", lineCount: 10 }]);
    assert.deepEqual(listDebtItemLines(log, 150), []);
});
