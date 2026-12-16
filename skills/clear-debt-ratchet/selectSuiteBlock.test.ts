import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { spawnSync } from "node:child_process";
// import { writeFileSync } from "node:fs";
import { createEmptyRunState } from "./runState.ts";
// import { formatFailingKey, NAMELESS_FAILING_TEST, selectCodeChangeBlock, selectRerunBlock, selectSuiteBlock } from "./selectSuiteBlock.ts";
// import { createNamelessFailingTest, formatFailingKey, selectCodeChangeBlock, selectRerunBlock, selectSuiteBlock } from "./selectSuiteBlock.ts";
import { createNamelessFailingTest, formatFailingKey, selectRerunBlock, selectSuiteBlock } from "./selectSuiteBlock.ts";
// import { createFolder } from "./skillBodyTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";

// const alpha = { file: "a.test.ts", name: "alpha" };
// const beta = { file: "b.test.ts", name: "beta" };

// test("test_Q_FULL_SUITE_PASSED_CHECK_yes_to_B_REMEMBER_TEST_SUITE_RESULT", () => {
//     assert.equal(selectSuiteBlock(true, formatFailingKey([]), []), SketchBlock.B_REMEMBER_TEST_SUITE_RESULT);
// });

test("test_a_passed_suite_with_no_stuck_line_is_complete", () => {
    assert.equal(selectSuiteBlock(true, formatFailingKey([]), createEmptyRunState()), SketchBlock.B_RUN_IS_COMPLETE);
});

test("test_Q_FULL_SUITE_PASSED_CHECK_no_to_Q_SAME_FULL_SUITE_FAILS_CHECK", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    const failKey = formatFailingKey([alpha]);
    assert.equal(selectSuiteBlock(false, failKey, { ...createEmptyRunState(), suiteFailKeys: [failKey] }), SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
});

test("test_Q_SAME_FULL_SUITE_FAILS_CHECK_yes_to_B_STOP_SAME_FULL_SUITE_FAILS", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    const beta = { file: "b.test.ts", name: "beta" };
    const failKey = formatFailingKey([alpha, beta]);
    const earlierKeys = [formatFailingKey([beta, alpha]), formatFailingKey([beta])];
    assert.equal(selectSuiteBlock(false, failKey, { ...createEmptyRunState(), suiteFailKeys: earlierKeys }), SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
});

test("test_Q_SAME_FULL_SUITE_FAILS_CHECK_no_to_B_FIX_CODE_OF_FAILING_TESTS", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    assert.equal(selectSuiteBlock(false, formatFailingKey([alpha]), createEmptyRunState()), SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});

test("test_the_same_test_name_in_another_file_gives_another_key", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    assert.notEqual(formatFailingKey([alpha]), formatFailingKey([{ ...alpha, file: "b.test.ts" }]));
});

test("test_a_failed_run_with_no_test_name_gives_the_key_of_the_nameless_test", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    assert.equal(formatFailingKey([]), formatFailingKey([createNamelessFailingTest()]));
    assert.notEqual(formatFailingKey([]), formatFailingKey([alpha]));
});

test("test_Q_CODE_FIX_PASSED_CHECK_yes_to_B_FAILING_TESTS_PASS_AGAIN", () => {
    assert.equal(selectRerunBlock([], []), SketchBlock.B_FAILING_TESTS_PASS_AGAIN);
});

test("test_Q_CODE_FIX_PASSED_CHECK_no_to_Q_SAME_FAILING_TESTS_CHECK", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    assert.equal(selectRerunBlock([alpha], [formatFailingKey([alpha])]), SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_Q_SAME_FAILING_TESTS_CHECK_yes_to_B_STOP_NO_TEST_REPAIRED", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    const beta = { file: "b.test.ts", name: "beta" };
    const earlierKeys = [formatFailingKey([alpha]), formatFailingKey([beta])];
    assert.equal(selectRerunBlock([alpha], earlierKeys), SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_Q_SAME_FAILING_TESTS_CHECK_no_to_B_FIX_CODE_OF_FAILING_TESTS", () => {
    const alpha = { file: "a.test.ts", name: "alpha" };
    assert.equal(selectRerunBlock([alpha], []), SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});

// Out of use: selectCodeChangeBlock is turned off, and checkCodeChange.ts gives no block.
// test("test_Q_CODE_CHANGED_CHECK_yes_to_B_RUN_FULL_TEST_SUITE", () => {
//     const state = { ...createEmptyRunState(), suiteFileHashes: { "/r/a.ts": "1" } };
//     assert.equal(selectCodeChangeBlock({ "/r/a.ts": "2" }, state), SketchBlock.B_RUN_FULL_TEST_SUITE);
// });
//
// test("test_Q_CODE_CHANGED_CHECK_no_to_B_RUN_IS_COMPLETE", () => {
//     // the start hashes differ, but the suite already saw this code
//     const state = { ...createEmptyRunState(), startFileHashes: { "/r/a.ts": "1" }, suiteFileHashes: { "/r/a.ts": "2" }, hasFoundDebt: true };
//     assert.equal(selectCodeChangeBlock({ "/r/a.ts": "2" }, state), SketchBlock.B_RUN_IS_COMPLETE);
// });
//
// test("test_no_suite_yet_and_debt_found_runs_the_suite", () => {
//     const state = { ...createEmptyRunState(), startFileHashes: { "/r/a.ts": "1" }, hasFoundDebt: true };
//     assert.equal(selectCodeChangeBlock({ "/r/a.ts": "1" }, state), SketchBlock.B_RUN_FULL_TEST_SUITE);
// });
//
// test("test_no_suite_yet_and_a_changed_file_runs_the_suite", () => {
//     const state = { ...createEmptyRunState(), startFileHashes: { "/r/a.ts": "1" } };
//     assert.equal(selectCodeChangeBlock({ "/r/a.ts": "2" }, state), SketchBlock.B_RUN_FULL_TEST_SUITE);
// });
//
// test("test_a_run_with_no_debt_and_no_change_is_complete", () => {
//     const state = { ...createEmptyRunState(), startFileHashes: { "/r/a.ts": "1" } };
//     assert.equal(selectCodeChangeBlock({ "/r/a.ts": "1" }, state), SketchBlock.B_RUN_IS_COMPLETE);
// });

// test_checkCodeChange_prints_the_block_and_the_test_step_lines is in checkCodeChange.test.ts now.
