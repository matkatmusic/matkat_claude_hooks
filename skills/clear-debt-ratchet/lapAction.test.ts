// The rules that do not depend on the lap phase: done and split.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { LapActionName, LapKind, selectLapAction } from "./lapAction.ts";
import { LapActionName, LapPhase, selectLapAction } from "./lapAction.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

function assertTotalZeroGivesDone(): void {
    // No debt is left, so the loop is done.
    assert.equal(selectLapAction(buildLapFacts({ total: 0 }), buildLapState({})).action, LapActionName.Done);
}

function assertTotalZeroInTheMiddleOfALapGivesDone(): void {
    // The debt is gone after the rename phase.
    const state = buildLapState({ lapCount: 1, nextPhase: LapPhase.Values });
    assert.equal(selectLapAction(buildLapFacts({ total: 0 }), state).action, LapActionName.Done);
}

function assertLongFileOnFirstLapGivesSplit(): void {
    // A long file on the first lap needs a split lap.
    assert.equal(selectLapAction(buildLapFacts({ splitFiles: ["a.ts"] }), buildLapState({})).action, LapActionName.Split);
}

function assertSameSplitFilesAfterASplitLapGivesStop(): void {
    // The last action was a split of the same files, in another order.
    const state = buildLapState({ lastSplitFiles: ["a.ts", "b.ts"] });
    const splitFiles = ["b.ts", "a.ts"];
    // The split lap changed nothing, so the loop stops.
    assert.equal(selectLapAction(buildLapFacts({ splitFiles }), state).action, LapActionName.Stop);
    // The input lists keep their order.
    assert.deepEqual(splitFiles, ["b.ts", "a.ts"]);
    assert.deepEqual(state.lastSplitFiles, ["a.ts", "b.ts"]);
}

function assertOtherSplitFilesAfterASplitLapGivesSplit(): void {
    // A new long file needs another split lap.
    const state = buildLapState({ lastSplitFiles: ["a.ts"] });
    assert.equal(selectLapAction(buildLapFacts({ splitFiles: ["b.ts"] }), state).action, LapActionName.Split);
}

function assertDebtOnFirstLapGivesFix(): void {
    // No state yet, so the debt list is never the same and lap 1 starts.
    const choice = selectLapAction(buildLapFacts({ debtLines: [] }), buildLapState({}));
    assert.equal(choice.action, LapActionName.Fix);
    assert.equal(choice.isLapStart, true);
}

// Obsolete: the loop now compares the debt lines of two lap starts, not the totals of two fix laps.
// function assertTotalLowerThanLastFixLapGivesFix(): void {
//     const previousLaps = [{ kind: LapKind.Fix, total: 10, splitFiles: [] }];
//     assert.equal(selectLapAction(9, [], previousLaps).action, LapActionName.Fix);
// }
//
// function assertTotalEqualToLastFixLapGivesStop(): void {
//     const previousLaps = [
//         { kind: LapKind.Fix, total: 10, splitFiles: [] },
//         { kind: LapKind.Split, total: 12, splitFiles: ["a.ts"] },
//     ];
//     assert.equal(selectLapAction(10, [], previousLaps).action, LapActionName.Stop);
// }
//
// function assertTotalHigherAfterASplitLapDoesNotStop(): void {
//     const previousLaps = [
//         { kind: LapKind.Fix, total: 200, splitFiles: [] },
//         { kind: LapKind.Split, total: 192, splitFiles: ["a.ts"] },
//     ];
//     assert.equal(selectLapAction(194, [], previousLaps).action, LapActionName.Fix);
// }

function main(): void {
    test("test_total_zero_gives_done", assertTotalZeroGivesDone);
    test("test_total_zero_in_the_middle_of_a_lap_gives_done", assertTotalZeroInTheMiddleOfALapGivesDone);
    test("test_long_file_on_first_lap_gives_split", assertLongFileOnFirstLapGivesSplit);
    test("test_same_split_files_after_a_split_lap_gives_stop", assertSameSplitFilesAfterASplitLapGivesStop);
    test("test_other_split_files_after_a_split_lap_gives_split", assertOtherSplitFilesAfterASplitLapGivesSplit);
    test("test_debt_on_first_lap_gives_fix", assertDebtOnFirstLapGivesFix);
    // test("test_total_lower_than_last_fix_lap_gives_fix", assertTotalLowerThanLastFixLapGivesFix);
    // test("test_total_equal_to_last_fix_lap_gives_stop", assertTotalEqualToLastFixLapGivesStop);
    // test("test_total_higher_after_a_split_lap_does_not_stop", assertTotalHigherAfterASplitLapDoesNotStop);
}

if (import.meta.main) {
    main();
}
