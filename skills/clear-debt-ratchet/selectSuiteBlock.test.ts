import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatFailingKey, NAMELESS_FAILING_TEST, selectRerunBlock, selectSuiteBlock } from "./selectSuiteBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";

const alpha = { file: "a.test.ts", name: "alpha" };
const beta = { file: "b.test.ts", name: "beta" };

test("test_Q_FULL_SUITE_PASSED_CHECK_yes_to_B_REMEMBER_TEST_SUITE_RESULT", () => {
    assert.equal(selectSuiteBlock(true, formatFailingKey([]), []), SketchBlock.B_REMEMBER_TEST_SUITE_RESULT);
});

test("test_Q_FULL_SUITE_PASSED_CHECK_no_to_Q_SAME_FULL_SUITE_FAILS_CHECK", () => {
    const failKey = formatFailingKey([alpha]);
    assert.equal(selectSuiteBlock(false, failKey, [failKey]), SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
});

test("test_Q_SAME_FULL_SUITE_FAILS_CHECK_yes_to_B_STOP_SAME_FULL_SUITE_FAILS", () => {
    const failKey = formatFailingKey([alpha, beta]);
    const earlierKeys = [formatFailingKey([beta, alpha]), formatFailingKey([beta])];
    assert.equal(selectSuiteBlock(false, failKey, earlierKeys), SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
});

test("test_Q_SAME_FULL_SUITE_FAILS_CHECK_no_to_B_FIX_CODE_OF_FAILING_TESTS", () => {
    assert.equal(selectSuiteBlock(false, formatFailingKey([alpha]), []), SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});

test("test_the_same_test_name_in_another_file_gives_another_key", () => {
    assert.notEqual(formatFailingKey([alpha]), formatFailingKey([{ ...alpha, file: beta.file }]));
});

test("test_a_failed_run_with_no_test_name_gives_the_key_of_the_nameless_test", () => {
    assert.equal(formatFailingKey([]), formatFailingKey([NAMELESS_FAILING_TEST]));
    assert.notEqual(formatFailingKey([]), formatFailingKey([alpha]));
});

test("test_Q_CODE_FIX_PASSED_CHECK_yes_to_B_FAILING_TESTS_PASS_AGAIN", () => {
    assert.equal(selectRerunBlock([], []), SketchBlock.B_FAILING_TESTS_PASS_AGAIN);
});

test("test_Q_CODE_FIX_PASSED_CHECK_no_to_Q_SAME_FAILING_TESTS_CHECK", () => {
    assert.equal(selectRerunBlock([alpha], [formatFailingKey([alpha])]), SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_Q_SAME_FAILING_TESTS_CHECK_yes_to_B_STOP_NO_TEST_REPAIRED", () => {
    const earlierKeys = [formatFailingKey([alpha]), formatFailingKey([beta])];
    assert.equal(selectRerunBlock([alpha], earlierKeys), SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_Q_SAME_FAILING_TESTS_CHECK_no_to_B_FIX_CODE_OF_FAILING_TESTS", () => {
    assert.equal(selectRerunBlock([alpha], []), SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});
