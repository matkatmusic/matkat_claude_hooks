// Stuck items: a line that stays after its box is set aside. No open debt gives the exit.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createEmptyRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { isEveryLineStuck, listStuckItems, selectLapWork } from "./stuckItems.ts";
// import { createDebt, getCommentLine, getLongLine, getVerbLine, listBlocksUntilStop } from "./stuckItemsTestHelpers.ts";
import { createDebt, getCommentLine, getLongLine, getVerbLine, listBlocksUntilExit } from "./stuckItemsTestHelpers.ts";

test("test_a_run_where_nothing_can_be_fixed_ends_at_the_exit_after_one_box_of_each_kind", () => {
    const state = createEmptyRunState();
    const blocks = listBlocksUntilExit(createDebt({ longFile: [getLongLine()], functionName: [getVerbLine()], other: [getCommentLine()] }), state);
    assert.deepEqual(blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_RENAME_FUNCTIONS, SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.equal(new Set(state.debtKeys).size, state.debtKeys.length);
});

// Out of use: the retry is after a passing suite now. See recordFailingTestsRules.test.ts.
// test("test_a_retry_that_removes_debt_gives_each_stuck_item_a_new_try", () => {
//     const state = createEmptyRunState();
//     const debt = createDebt({ longFile: [getLongLine()], functionName: [getVerbLine()] });
//     selectLapWork(debt, state, false);
//     selectLapWork(debt, state, false);
//     assert.equal(selectLapWork(debt, state, false).block, SketchBlock.B_SPLIT_FILES);
//     assert.equal(selectLapWork(debt, state, false).block, SketchBlock.B_RENAME_FUNCTIONS);
//     // the retry of the names repairs the name, so the long file gets one more try
//     const lap = selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
//     assert.equal(lap.block, SketchBlock.B_SPLIT_FILES);
// });

test("test_new_debt_of_a_stuck_kind_is_not_stuck", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    const newLine = "/r/new.ts: longer than the limit, 300 lines";
    const lap = selectLapWork(createDebt({ longFile: [getLongLine(), newLine] }), state, false);
    assert.deepEqual([lap.block, lap.debt.longFile], [SketchBlock.B_SPLIT_FILES, [newLine]]);
});

test("test_a_new_line_in_a_file_with_a_stuck_line_opens_the_file", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
    const lap = selectLapWork(createDebt({ other: [getCommentLine(), "/r/c.ts: missing test"] }), state, false);
    assert.deepEqual(lap.debt.other, [getCommentLine(), "/r/c.ts: missing test"]);
});

// test("test_one_of_two_equal_lines_removed_is_removed_debt", () => {
//     const state = createEmptyRunState();
//     selectLapWork(createDebt({ other: [getCommentLine(), getCommentLine()] }), state, false);
//     selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
//     assert.deepEqual(state.stuckLines, []);
// });
test("test_one_of_two_equal_lines_removed_makes_the_other_line_stuck", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ other: [getCommentLine(), getCommentLine()] }), state, false);
    selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
    assert.deepEqual(state.stuckLines, [getCommentLine()]);
});

test("test_a_scan_of_file_names_only_keeps_the_stuck_items", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFile: [getLongLine()] }), state, false);
    selectLapWork(createDebt({ longFile: [getLongLine()], other: [getCommentLine()] }), state, false);
    selectLapWork(createDebt({ fileName: ["/r/a-b.ts: bad file name"] }), state, true);
    assert.ok(state.stuckLines.includes(getLongLine()));
});

test("test_the_stuck_items_name_their_kind_and_their_line", () => {
    const debt = createDebt({ longFile: [getLongLine()], other: ["/r/d.py:3: getattr(a)", getCommentLine()] });
    assert.deepEqual(listStuckItems(debt, ["/r/d.py:3: getattr(a)", getLongLine()]), [`longFile: ${getLongLine()}`, "other: /r/d.py:3: getattr(a)"]);
});

test("test_the_names_of_the_last_box_that_stay_are_stuck", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ fileName: ["/r/a-b.ts: bad file name"] }), state, true);
    assert.equal(isEveryLineStuck(["/r/a-b.ts: bad file name"], state), true);
    assert.equal(isEveryLineStuck(["/r/a-b.ts: bad file name", "/r/c-d.ts: bad file name"], state), false);
});
