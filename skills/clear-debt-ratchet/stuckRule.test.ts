// The stuck rule: a line of the last box that stays is stuck at once.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepairs, executeFakeProject, getFileLine, getNameLine } from "./cycleItemsTestHelpers.ts";
import { createEmptyRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createDebt, getCommentLine, getLongFunctionLine } from "./stuckItemsTestHelpers.ts";
import { listStuckItems, selectLapWork } from "./stuckItems.ts";

test("test_three_lines_in_a_box_and_two_go_away_makes_one_stuck_and_the_next_box_gets_the_next_debt", () => {
    // a box holds three long function lines of three files, and the other debt waits
    const state = createEmptyRunState();
    const lineOfA = getLongFunctionLine("a.ts", 20);
    const lineOfB = getLongFunctionLine("b.ts", 21);
    const lineOfC = getLongFunctionLine("c.ts", 22);
    const firstLap = selectLapWork(createDebt({ longFunction: [lineOfA, lineOfB, lineOfC], other: [getCommentLine()] }), state, false);
    assert.equal(firstLap.block, SketchBlock.B_REFACTOR_LONG_FUNCTIONS);
    // the box removes two lines, and the third line is still there
    const secondLap = selectLapWork(createDebt({ longFunction: [lineOfB], other: [getCommentLine()] }), state, false);
    // the line that stayed is stuck, and the next box gets the other debt
    assert.deepEqual(state.stuckLines, [lineOfB]);
    assert.equal(secondLap.block, SketchBlock.B_FIX_OTHER_DEBT);
});

test("test_a_stuck_place_line_whose_line_number_moved_stays_stuck", () => {
    // a box holds one place line
    const state = createEmptyRunState();
    selectLapWork(createDebt({ other: ["a.txt:1: x"] }), state, false);
    // the box edits the file, the place is still there, and its line number is 3 now
    const movedDebt = createDebt({ other: ["a.txt:3: x"] });
    const secondLap = selectLapWork(movedDebt, state, false);
    // the place is stuck and the block is the exit
    assert.equal(secondLap.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.deepEqual(listStuckItems(movedDebt, state.stuckLines), ["other: a.txt:3: x"]);
});

test("test_a_function_that_went_from_200_to_90_lines_is_open_and_not_stuck", () => {
    // a box holds one function of 200 lines
    const state = createEmptyRunState();
    selectLapWork(createDebt({ longFunction: [getLongFunctionLine("a.ts", 200)] }), state, false);
    // the function has 90 lines after the box
    const secondLap = selectLapWork(createDebt({ longFunction: [getLongFunctionLine("a.ts", 90)] }), state, false);
    // the line is not stuck, and the function gets a box again
    assert.deepEqual(state.stuckLines, []);
    assert.equal(secondLap.block, SketchBlock.B_REFACTOR_LONG_FUNCTIONS);
});

test("test_a_line_of_a_kind_that_had_no_box_yet_is_not_stuck", () => {
    // a box holds a long file, and the other debt has no box yet
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line], other: [getCommentLine()] });
    selectLapWork(debt, state, false);
    // the long file stays, and the comment line stays too
    const secondLap = selectLapWork(debt, state, false);
    assert.deepEqual(state.stuckLines, [getFileLine(206).line]);
    assert.equal(secondLap.block, SketchBlock.B_FIX_OTHER_DEBT);
});

test("test_when_all_debt_is_stuck_the_block_is_the_exit", () => {
    // the box removes nothing from its two lines
    const state = createEmptyRunState();
    const debt = createDebt({ other: [getCommentLine(), "/r/d.ts: long comment"] });
    selectLapWork(debt, state, false);
    const secondLap = selectLapWork(debt, state, false);
    // the exit box comes, and it names both stuck lines
    assert.equal(secondLap.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.equal(listStuckItems(debt, state.stuckLines).length, 2);
});

test("test_two_boxes_that_undo_each_other_end_at_the_exit_box_within_50_laps", () => {
    // a long file box brings a function name line, and the name box brings the long file back
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line] });
    const run = executeFakeProject(debt, state, createRepairs([getFileLine(206), getNameLine()]), 50);
    // the loop ends at the exit box and the lines are set aside
    assert.equal(run.blocks.at(-1), SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.ok(run.lap.reason);
    assert.ok(state.stuckLines.length > 0);
});
