// Turned off with listDebt.ts: listDebtItems.test.ts holds the long file tests of the skill code lines now.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { listDebtLines } from "./listDebt.ts";
// import { createLogOfOneFile } from "./listDebtLongFileTestHelpers.ts";
//
// test("test_a_file_over_the_limit_with_no_other_debt_gives_one_line", () => {
//     assert.deepEqual(listDebtLines(createLogOfOneFile("/r/a.ts", 151), 150), ["/r/a.ts: file is longer than 150 lines"]);
// });
//
// test("test_a_file_over_the_limit_with_other_debt_gives_its_other_lines_and_the_long_file_line", () => {
//     const lines = listDebtLines(createLogOfOneFile("/r/a.ts", 151, true), 150);
//     assert.deepEqual(lines, ["/r/a.ts: missing test file", "/r/a.ts: file is longer than 150 lines"]);
// });
//
// test("test_a_file_at_exactly_the_limit_gives_no_line", () => {
//     assert.deepEqual(listDebtLines(createLogOfOneFile("/r/a.ts", 150), 150), []);
// });
//
// test("test_the_long_file_line_is_the_same_text_after_the_file_grows_by_10_lines", () => {
//     const linesBefore = listDebtLines(createLogOfOneFile("/r/a.ts", 151), 150);
//     const linesAfter = listDebtLines(createLogOfOneFile("/r/a.ts", 161), 150);
//     assert.deepEqual(linesAfter, linesBefore);
// });
//
// test("test_a_file_under_the_limit_after_a_split_gives_no_line", () => {
//     assert.deepEqual(listDebtLines(createLogOfOneFile("/r/a.ts", 40), 150), []);
// });
//
// test("test_a_test_file_over_the_limit_gives_the_long_file_line", () => {
//     const lines = listDebtLines(createLogOfOneFile("/r/a.test.ts", 151), 150);
//     assert.deepEqual(lines, ["/r/a.test.ts: file is longer than 150 lines"]);
// });
//
// test("test_a_python_test_file_over_the_limit_gives_the_long_file_line", () => {
//     const lines = listDebtLines(createLogOfOneFile("/r/test_a.py", 151), 150);
//     assert.deepEqual(lines, ["/r/test_a.py: file is longer than 150 lines"]);
// });
//
// test("test_a_test_helper_file_over_the_limit_gives_the_long_file_line", () => {
//     const lines = listDebtLines(createLogOfOneFile("/r/aTestHelpers.ts", 151), 150);
//     assert.deepEqual(lines, ["/r/aTestHelpers.ts: file is longer than 150 lines"]);
// });
//
// test("test_a_log_of_file_name_items_gives_no_long_file_line", () => {
//     const lines = listDebtLines(createLogOfOneFile("/r/a.ts", 151, true, true), 150);
//     assert.deepEqual(lines, ["/r/a.ts: missing test file"]);
// });
