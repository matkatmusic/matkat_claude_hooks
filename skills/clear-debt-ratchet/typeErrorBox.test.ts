// Type errors are work of the other-debt box, with no box of their own.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildTypeError } from "./lapTestHelper.ts";
import { buildUnfixedRepairJobs } from "./scanRunDebt.ts";
import { createEmptyRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createDebt, getCommentLine } from "./stuckItemsTestHelpers.ts";
import { listStuckItems, selectLapWork } from "./stuckItems.ts";

test("test_a_type_error_that_no_box_repairs_gets_one_retry_and_is_named", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ typeError: ["/r/a.ts: TS2307: Cannot find module 'x'."] });
    const blocks = [selectLapWork(debt, state, false).block, selectLapWork(debt, state, false).block, selectLapWork(debt, state, false).block];
    assert.deepEqual(blocks, [SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_STOP_NO_DEBT_REMOVED]);
    assert.deepEqual(listStuckItems(debt, state.stuckLines), ["typeError: /r/a.ts: TS2307: Cannot find module 'x'."]);
});

test("test_a_box_with_type_and_other_debt_that_repairs_nothing_sets_both_aside", () => {
    const state = createEmptyRunState();
    const debt = createDebt({ typeError: ["/r/b.ts: TS2322: x"], other: [getCommentLine()] });
    selectLapWork(debt, state, false);
    const work = selectLapWork(debt, state, false);
    // the second lap is the retry of the type error: nothing is open
    assert.deepEqual(state.stuckLines, ["/r/b.ts: TS2322: x", getCommentLine()]);
    assert.deepEqual([work.debt.typeError, work.debt.other], [["/r/b.ts: TS2322: x"], []]);
});

test("test_a_type_error_that_a_box_makes_in_another_file_gets_the_other_debt_box", () => {
    const state = createEmptyRunState();
    selectLapWork(createDebt({ other: [getCommentLine()] }), state, false);
    const next = selectLapWork(createDebt({ typeError: ["/r/b.ts: TS2322: x"] }), state, false);
    assert.equal(next.block, SketchBlock.B_FIX_OTHER_DEBT);
    assert.deepEqual(next.debt.typeError, ["/r/b.ts: TS2322: x"]);
});

test("test_a_fix_file_that_crashes_at_load_also_gets_a_repair_helper", () => {
    const loadFailures = [{ filePath: "/repo/a.ts", errorText: "boom" }];
    const scan = { debt: createDebt({}), typeErrors: [buildTypeError("/repo/a.ts", 1)], loadFailures, lossLines: [] };
    const jobs = buildUnfixedRepairJobs("/repo", ["a.ts"], scan);
    assert.deepEqual(jobs, [{ filePath: "/repo/a.ts", problems: ["crashes at load: boom"] }]);
});

test("test_a_box_that_repairs_type_and_style_lines_is_not_a_cycle", () => {
    const state = createEmptyRunState();
    // both lines are of one file
    const debt = createDebt({ typeError: ["/r/c.ts: TS2322: x"], other: [getCommentLine()] });
    const first = selectLapWork(debt, state, false);
    const second = selectLapWork(createDebt({}), state, false);
    assert.deepEqual([first.block, second.block], [SketchBlock.B_FIX_OTHER_DEBT, SketchBlock.B_EXIT_DEBT_FIXING_LOOP]);
    assert.deepEqual([state.cycleLines, state.stuckLines], [[], []]);
});
