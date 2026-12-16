// A cycle of boxes: its items are set aside, the other kinds get their boxes, and the run ends.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatLineShape } from "./cycleItems.ts";
import { createRepairs, executeFakeProject, getFileLine, getGlobalLine, getNameLine } from "./cycleItemsTestHelpers.ts";
import type { SketchLap } from "./launchSketchBox.ts";
import { createRepo } from "./renameDebtTestHelper.ts";
import { createEmptyRunState, resetDebtLoopLists } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { buildLapAnswer } from "./sketchLapAnswer.ts";
import { createDebt, getCommentLine } from "./stuckItemsTestHelpers.ts";
import { listStuckItems, selectLapWork } from "./stuckItems.ts";

test("test_a_cycle_of_two_kinds_is_set_aside_and_the_other_kind_gets_its_box", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line], other: [getCommentLine()] });
    const run = executeFakeProject(debt, state, createRepairs([getFileLine(206), getNameLine()]));
    // the third lap repeats the first: the long file is set aside
    assert.deepEqual(run.blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_RENAME_FUNCTIONS, SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual(listStuckItems(debt, state.stuckLines), [`longFile: ${getFileLine(206).line}`]);
    assert.ok(run.lap.reason);
});

test("test_a_cycle_of_three_kinds_ends_with_its_line_stuck", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line], other: [getCommentLine()] });
    const run = executeFakeProject(debt, state, createRepairs([getFileLine(206), getNameLine(), getGlobalLine()]));
    assert.deepEqual(run.blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_RENAME_FUNCTIONS, SketchBlock.B_CONVERT_GLOBAL_VARIABLES, SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual(listStuckItems(debt, state.stuckLines), [`longFile: ${getFileLine(206).line}`]);
});

test("test_a_cycle_with_no_other_debt_ends_at_the_exit_with_a_reason", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line] });
    const run = executeFakeProject(debt, state, createRepairs([getFileLine(206), getNameLine()]));
    assert.deepEqual(run.blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_RENAME_FUNCTIONS, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual(listStuckItems(debt, state.stuckLines), [`longFile: ${getFileLine(206).line}`]);
    assert.ok(run.lap.reason);
});

// Out of use: the retry is after a passing suite now. See recordFailingTestsRules.test.ts.
// test("test_a_retry_that_repairs_the_cycle_reaches_the_exit_with_no_stuck_item", () => {
//     const state = createEmptyRunState();
//     const debt = createDebt({ longFile: [getFileLine(206).line] });
//     selectLapWork(debt, state, false);
//     selectLapWork(createDebt({ functionName: [getNameLine().line] }), state, false);
//     // the retry sees both kinds and repairs the item: no line comes back
//     const run = executeFakeProject(debt, state, new Map());
//     assert.deepEqual(run.blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
//     assert.deepEqual(state.stuckLines, []);
// });

test("test_new_debt_that_a_retry_brings_and_that_had_no_box_gets_a_box", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line] });
    selectLapWork(debt, state, false);
    // the long file stays, so the next lap is its retry
    selectLapWork(debt, state, false);
    const lap = selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
    assert.deepEqual([lap.block, state.stuckLines], [SketchBlock.B_FIX_OTHER_DEBT, []]);
});

test("test_a_cycle_whose_lines_come_back_with_other_numbers_ends", () => {
    const state = createEmptyRunState();
    const first = createDebt({ longFile: [getFileLine(206).line] });
    const second = createDebt({ longFunction: ["/r/a.ts: Function 'a' has too many lines (16). Maximum allowed is 15."] });
    const third = createDebt({ longFile: [getFileLine(204).line] });
    // const fourth = createDebt({ longFunction: ["/r/a.ts: Function 'a' has too many lines (18). Maximum allowed is 15."] });
    const blocks: SketchBlock[] = [];
    for (const debt of [first, second, third])
        blocks.push(selectLapWork(debt, state, false).block);
    // the third lap has the shape of the first lap, so its line is set aside
    assert.deepEqual(blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_REFACTOR_LONG_FUNCTIONS, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual(listStuckItems(third, state.stuckLines), [`longFile: ${third.longFile[0]}`]);
});

test("test_a_file_that_only_shrinks_gets_a_box_each_time", () => {
    const state = createEmptyRunState();
    const blocks: SketchBlock[] = [];
    for (const lineCount of [300, 200, 170])
        blocks.push(selectLapWork(createDebt({ longFile: [getFileLine(lineCount).line] }), state, false).block);
    assert.deepEqual(blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_SPLIT_FILES, SketchBlock.B_SPLIT_FILES]);
    assert.deepEqual(state.stuckLines, []);
});

test("test_the_lap_answer_of_the_exit_of_a_cycle_holds_the_reason", () => {
    const debt = createDebt({ longFile: [getFileLine(206).line] });
    const state = { ...createEmptyRunState(), cycleLines: [...debt.longFile], stuckLines: debt.longFile };
    const lap = { settings: { repoRoot: createRepo({}) }, scan: { debt } } as unknown as SketchLap;
    const answer = buildLapAnswer(lap, state, 1, false);
    assert.equal(answer.block, SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
    assert.ok(answer.reason);
});

test("test_an_exit_with_no_cycle_has_no_reason", () => {
    const repairs = new Map([[getFileLine(206).line, getFileLine(206)]]);
    const run = executeFakeProject(createDebt({ longFile: [getFileLine(206).line] }), createEmptyRunState(), repairs);
    assert.deepEqual(run.blocks, [SketchBlock.B_SPLIT_FILES, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.equal(run.lap.reason, undefined);
});

test("test_an_exit_after_the_retry_has_no_reason", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line] });
    const otherDebt = createDebt({ other: [getCommentLine()] });
    // the third lap repeats the first, so the cycle rule sets the long file aside
    for (const lapDebt of [debt, createDebt({ functionName: [getNameLine().line] }), debt])
        selectLapWork(lapDebt, state, false);
    // the retry after a passing suite empties the stuck lines and the lists of the debt loop
    state.stuckLines = [];
    resetDebtLoopLists(state);
    // the comment line stays after its box
    for (const lapDebt of [otherDebt, otherDebt])
        selectLapWork(lapDebt, state, false);
    const lap = selectLapWork(otherDebt, state, false);
    assert.deepEqual([lap.block, lap.reason], [SketchBlock.B_EXIT_DEBT_FIXING_LOOP, undefined]);
});

test("test_a_line_with_another_count_or_place_number_has_the_same_shape", () => {
    assert.equal(formatLineShape("/r/a.py:3: getattr(a)"), formatLineShape("/r/a.py:9: getattr(a)"));
    assert.equal(formatLineShape("/r/a.ts: longer than the limit, 206 lines"), formatLineShape("/r/a.ts: longer than the limit, 200 lines"));
    assert.notEqual(formatLineShape("/r/part-2.ts: missing test"), formatLineShape("/r/part-3.ts: missing test"));
    assert.notEqual(formatLineShape("/r/a.ts: TS2322: wrong type"), formatLineShape("/r/a.ts: TS2345: wrong type"));
});

test("test_a_scan_of_file_names_keeps_the_lines_of_a_cycle", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ longFile: [getFileLine(206).line], other: [getCommentLine()] });
    const nameDebt = createDebt({ functionName: [getNameLine().line], other: [getCommentLine()] });
    for (const lapDebt of [debt, nameDebt, debt])
        selectLapWork(lapDebt, state, false);
    selectLapWork(createDebt({ fileName: ["/r/a-b.ts: bad file name"] }), state, true);
    assert.deepEqual(state.stuckLines, [getFileLine(206).line]);
});
