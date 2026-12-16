// The arrows of the loop questions of clear-debt-ratchet-sketch.mmd.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createEmptyRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { selectLapWork } from "./stuckItems.ts";
// import { createDebt, getCommentLine, getLongLine, getVerbLine, listBlocksUntilStop } from "./stuckItemsTestHelpers.ts";
import { createDebt, getCommentLine, getLongLine, getVerbLine, listBlocksUntilExit } from "./stuckItemsTestHelpers.ts";

test("test_Q_DEBT_FOUND_CHECK_no_to_B_EXIT_DEBT_FIXING_LOOP", () => {
    const lap = selectLapWork(createDebt({}), createEmptyRunState(), false);
    assert.equal(lap.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
});

test("test_Q_LAST_BOX_REMOVED_DEBT_CHECK_no_to_B_SET_STUCK_ITEMS_ASIDE", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    assert.deepEqual(state.stuckLines, [getLongLine()]);
});

test("test_Q_LAST_BOX_REMOVED_DEBT_CHECK_yes_to_Q_OPEN_DEBT_CHECK", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    const lap = selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
    assert.deepEqual([lap.block, state.stuckLines], [SketchBlock.B_FIX_OTHER_DEBT, []]);
});

// Out of use: the retry is after a passing suite now. See recordFailingTestsRules.test.ts.
// test("test_Q_RETRY_BROUGHT_DEBT_BACK_CHECK_yes_to_B_SET_RETURNED_ITEMS_ASIDE", () => {
//     const state = createEmptyRunState();
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     selectLapWork(createDebt({ functionName: [getVerbLine()] }), state, false);
//     selectLapWork(createDebt({ functionName: [getVerbLine()] }), state, false);
//     // the retry removes the name debt and brings the long file back
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     assert.deepEqual([state.stuckLines, state.retriedLines.includes(getLongLine())], [[getLongLine()], true]);
// });
//
// test("test_Q_RETRY_BROUGHT_DEBT_BACK_CHECK_no_to_Q_OPEN_DEBT_CHECK", () => {
//     const state = createEmptyRunState();
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     // the retry removes the long file and brings no removed debt back
//     const lap = selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
//     assert.deepEqual([lap.block, state.stuckLines, state.retriedLines], [SketchBlock.B_FIX_OTHER_DEBT, [], []]);
// });

test("test_Q_OPEN_DEBT_CHECK_yes_to_Q_SAME_DEBT_AS_LAST_LAP_CHECK", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    const lap = selectLapWork(createDebt({ longFile: [getLongLine()], functionName: [getVerbLine()] }), state, false);
    assert.equal(lap.block, SketchBlock.B_RENAME_FUNCTIONS);
});

// test("test_Q_STUCK_ITEM_RETRY_CHECK_yes_to_B_RETRY_STUCK_ITEMS", () => {
//     const state = createEmptyRunState();
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     const lap = selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     assert.deepEqual([lap.block, state.retriedLines], [SketchBlock.B_SPLIT_FILES, [getLongLine()]]);
// });
//
// test("test_Q_STUCK_ITEM_RETRY_CHECK_no_to_B_STOP_NO_DEBT_REMOVED", () => {
//     const blocks = listBlocksUntilStop(createDebt({ longFile: [getLongLine()] }), createEmptyRunState());
//     assert.deepEqual(blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_SPLIT_FILES, SketchBlock.B_STOP_NO_DEBT_REMOVED]);
// });

test("test_Q_OPEN_DEBT_CHECK_no_to_B_EXIT_DEBT_FIXING_LOOP", () => {
    const blocks = listBlocksUntilExit(createDebt({ longFile: [getLongLine()] }), createEmptyRunState());
    assert.deepEqual(blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
});

// Out of use: a repeated lap no longer stops the run, its items are set aside.
// test("test_Q_SAME_DEBT_AS_LAST_LAP_CHECK_yes_to_B_STOP_NO_DEBT_REMOVED", () => {
//     const state = createEmptyRunState();
//     // two boxes that undo each other give the first lap again
//     selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     selectLapWork(createDebt({ functionName: [getVerbLine()] }), state, false);
//     const lap = selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     assert.equal(lap.block, SketchBlock.B_STOP_NO_DEBT_REMOVED);
// });

test("test_Q_SAME_DEBT_AS_LAST_LAP_CHECK_yes_to_B_SET_REPEATED_ITEMS_ASIDE", () => {
    const state = createEmptyRunState();
    // two boxes that undo each other give the first lap again
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    selectLapWork(createDebt({ functionName: [getVerbLine()] }), state, false);
    const lap = selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    // assert.deepEqual([lap.block, state.stuckLines, state.retriedLines], [SketchBlock.B_SPLIT_FILES, [getLongLine()], [getLongLine()]]);
    assert.deepEqual([lap.block, state.stuckLines], [SketchBlock.B_EXIT_DEBT_FIXING_LOOP, [getLongLine()]]);
});

test("test_Q_SAME_DEBT_AS_LAST_LAP_CHECK_no_to_Q_NEEDS_RENAMING_DEBT_CHECK", () => {
    const lap = selectLapWork(createDebt({ fileName: ["/r/a-b.ts: bad file name"] }), createEmptyRunState(), false);
    assert.equal(lap.block, SketchBlock.B_RENAME_FILES);
});
