// The test phase rules: the block of each suite run and rerun, and the lists that a block resets.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { storeTestRun, TestRunKind } from "./recordFailingTests.ts";
import { createRepoWithState, createRun, getAlphaTest, getBetaTest } from "./recordFailingTestsRulesTestHelpers.ts";
import { readRunState, writeRunState } from "./runState.ts";
import { formatFailingKey } from "./selectSuiteBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { selectLapWork } from "./stuckItems.ts";
import { createDebt, getLongLine } from "./stuckItemsTestHelpers.ts";

test("test_a_passed_suite_with_no_stuck_line_gives_the_complete_block", () => {
    // no line is stuck
    const repo = createRepoWithState({});
    // the suite passes
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, []));
    assert.equal(answer.block, SketchBlock.B_RUN_IS_COMPLETE);
});

test("test_a_passed_suite_with_stuck_lines_and_no_retry_yet_gives_the_retry_block_and_empties_the_stuck_lines", () => {
    // one line is stuck, and the retry is not done yet
    const repo = createRepoWithState({ stuckLines: [getLongLine()] });
    // the suite passes
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, []));
    // the block is the retry, the state knows the retry, and no line is stuck
    const state = readRunState(repo);
    assert.equal(answer.block, SketchBlock.B_RETRY_STUCK_ITEMS);
    assert.deepEqual([state.hasRetried, state.stuckLines], [true, []]);
});

test("test_a_passed_suite_with_stuck_lines_and_the_retry_done_gives_the_stuck_block", () => {
    // one line is stuck, and the retry is done
    const repo = createRepoWithState({ stuckLines: [getLongLine()], hasRetried: true });
    // the suite passes
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, []));
    // the block is the stop, and the stuck line stays
    assert.equal(answer.block, SketchBlock.B_STOP_DEBT_IS_STUCK);
    assert.deepEqual(readRunState(repo).stuckLines, [getLongLine()]);
});

test("test_a_failed_suite_with_the_same_failing_tests_as_an_earlier_suite_run_gives_the_stop_block", () => {
    // an earlier suite run failed with alpha and beta
    const alpha = getAlphaTest();
    const beta = getBetaTest();
    const repo = createRepoWithState({ suiteFailKeys: [formatFailingKey([alpha, beta]), formatFailingKey([alpha])] });
    // the suite fails with beta and alpha again
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, [beta, alpha]));
    assert.equal(answer.block, SketchBlock.B_STOP_SAME_FULL_SUITE_FAILS);
});

test("test_a_failed_suite_with_other_failing_tests_gives_the_fix_block", () => {
    // an earlier suite run failed with alpha
    const repo = createRepoWithState({ suiteFailKeys: [formatFailingKey([getAlphaTest()])] });
    // the suite fails with beta
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, [getBetaTest()]));
    assert.equal(answer.block, SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});

test("test_a_rerun_where_nothing_fails_gives_the_pass_again_block_and_resets_the_debt_loop_lists", () => {
    // the debt loop lists hold old laps
    const repo = createRepoWithState({ debtKeys: ["k"], shapeKeys: ["s"], boxShapes: ["b"], cycleLines: ["c"], lastBox: { lines: ["l"], debtLines: ["l"] }, stuckLines: [getLongLine()] });
    // the rerun passes
    const answer = storeTestRun(repo, createRun(TestRunKind.Rerun, []));
    // the lists are empty, and the stuck lines stay
    const state = readRunState(repo);
    assert.equal(answer.block, SketchBlock.B_FAILING_TESTS_PASS_AGAIN);
    assert.deepEqual([state.debtKeys, state.shapeKeys, state.boxShapes, state.cycleLines, state.lastBox], [[], [], [], [], undefined]);
    assert.deepEqual(state.stuckLines, [getLongLine()]);
});

test("test_a_rerun_with_the_same_failing_tests_as_the_suite_run_gives_the_stop_block", () => {
    // the suite fails with alpha
    const repo = createRepoWithState({});
    storeTestRun(repo, createRun(TestRunKind.Suite, [getAlphaTest()]));
    // the first fix repairs nothing, so alpha fails again
    const answer = storeTestRun(repo, createRun(TestRunKind.Rerun, [getAlphaTest()]));
    assert.equal(answer.block, SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_a_rerun_with_other_failing_tests_gives_the_fix_block_and_the_same_list_again_gives_the_stop_block", () => {
    // the suite fails with alpha and beta
    const repo = createRepoWithState({});
    storeTestRun(repo, createRun(TestRunKind.Suite, [getAlphaTest(), getBetaTest()]));
    // the first fix repairs beta
    const firstRerun = storeTestRun(repo, createRun(TestRunKind.Rerun, [getAlphaTest()]));
    assert.equal(firstRerun.block, SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
    // the second fix repairs nothing
    const secondRerun = storeTestRun(repo, createRun(TestRunKind.Rerun, [getAlphaTest()]));
    assert.equal(secondRerun.block, SketchBlock.B_STOP_NO_TEST_REPAIRED);
});

test("test_a_failure_list_of_an_earlier_test_phase_does_not_stop_a_later_test_phase", () => {
    // the first test phase: the suite fails with alpha, and the fix repairs it
    const repo = createRepoWithState({});
    storeTestRun(repo, createRun(TestRunKind.Suite, [getAlphaTest()]));
    storeTestRun(repo, createRun(TestRunKind.Rerun, []));
    // the second test phase: the suite fails with beta, and the first rerun fails with alpha
    storeTestRun(repo, createRun(TestRunKind.Suite, [getBetaTest()]));
    const answer = storeTestRun(repo, createRun(TestRunKind.Rerun, [getAlphaTest()]));
    assert.equal(answer.block, SketchBlock.B_FIX_CODE_OF_FAILING_TESTS);
});

test("test_after_the_retry_the_same_debt_gets_a_box_again_and_is_not_a_repeated_lap", () => {
    // the debt loop gave a box for a long file, the box removed nothing, and the loop exited
    const repo = createRepoWithState({});
    const debt = createDebt({ longFile: [getLongLine()] });
    const state = readRunState(repo);
    selectLapWork(debt, state, false);
    const exitLap = selectLapWork(debt, state, false);
    assert.equal(exitLap.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    writeRunState(repo, state);
    // the suite passes, and the retry block comes
    const answer = storeTestRun(repo, createRun(TestRunKind.Suite, []));
    assert.equal(answer.block, SketchBlock.B_RETRY_STUCK_ITEMS);
    // the same debt gets a box again
    const retryLap = selectLapWork(debt, readRunState(repo), false);
    assert.equal(retryLap.block, SketchBlock.B_SPLIT_FILES);
});
