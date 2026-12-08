import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LapActionName, LapKind, selectLapAction } from "./lapAction.ts";

function assertTotalZeroGivesDone(): void {
    // No debt is left, so the loop is done.
    assert.equal(selectLapAction(0, [], []).action, LapActionName.Done);
}

function assertLongFileOnFirstLapGivesSplit(): void {
    // A long file on the first lap needs a split lap.
    assert.equal(selectLapAction(5, ["a.ts"], []).action, LapActionName.Split);
}

function assertSameSplitFilesAfterASplitLapGivesStop(): void {
    // The last lap was a split lap of the same files.
    const previousLaps = [{ kind: LapKind.Split, total: 5, splitFiles: ["a.ts", "b.ts"] }];
    // The files come in another order.
    const splitFiles = ["b.ts", "a.ts"];
    // The split lap changed nothing, so the loop stops.
    assert.equal(selectLapAction(5, splitFiles, previousLaps).action, LapActionName.Stop);
    // The input lists keep their order.
    assert.deepEqual(splitFiles, ["b.ts", "a.ts"]);
    assert.deepEqual(previousLaps[0].splitFiles, ["a.ts", "b.ts"]);
}

function assertOtherSplitFilesAfterASplitLapGivesSplit(): void {
    // The last lap was a split lap of another file.
    const previousLaps = [{ kind: LapKind.Split, total: 5, splitFiles: ["a.ts"] }];
    // A new long file needs another split lap.
    assert.equal(selectLapAction(5, ["b.ts"], previousLaps).action, LapActionName.Split);
}

function assertDebtOnFirstLapGivesFix(): void {
    // Debt with no long file on the first lap needs a fix lap.
    assert.equal(selectLapAction(5, [], []).action, LapActionName.Fix);
}

function assertTotalLowerThanLastFixLapGivesFix(): void {
    // The last fix lap started with more debt.
    const previousLaps = [{ kind: LapKind.Fix, total: 10, splitFiles: [] }];
    // The fix lap removed debt, so another fix lap runs.
    assert.equal(selectLapAction(9, [], previousLaps).action, LapActionName.Fix);
}

function assertTotalEqualToLastFixLapGivesStop(): void {
    // A split lap comes after the last fix lap.
    const previousLaps = [
        { kind: LapKind.Fix, total: 10, splitFiles: [] },
        { kind: LapKind.Split, total: 12, splitFiles: ["a.ts"] },
    ];
    // The total did not go down since the last fix lap, so the loop stops.
    assert.equal(selectLapAction(10, [], previousLaps).action, LapActionName.Stop);
}

function assertTotalHigherAfterASplitLapDoesNotStop(): void {
    // A split lap raised the total from 192 to 194.
    const previousLaps = [
        { kind: LapKind.Fix, total: 200, splitFiles: [] },
        { kind: LapKind.Split, total: 192, splitFiles: ["a.ts"] },
    ];
    // The total is lower than at the last fix lap, so the loop continues.
    assert.equal(selectLapAction(194, [], previousLaps).action, LapActionName.Fix);
}

function main(): void {
    test("test_total_zero_gives_done", assertTotalZeroGivesDone);
    test("test_long_file_on_first_lap_gives_split", assertLongFileOnFirstLapGivesSplit);
    test("test_same_split_files_after_a_split_lap_gives_stop", assertSameSplitFilesAfterASplitLapGivesStop);
    test("test_other_split_files_after_a_split_lap_gives_split", assertOtherSplitFilesAfterASplitLapGivesSplit);
    test("test_debt_on_first_lap_gives_fix", assertDebtOnFirstLapGivesFix);
    test("test_total_lower_than_last_fix_lap_gives_fix", assertTotalLowerThanLastFixLapGivesFix);
    test("test_total_equal_to_last_fix_lap_gives_stop", assertTotalEqualToLastFixLapGivesStop);
    test("test_total_higher_after_a_split_lap_does_not_stop", assertTotalHigherAfterASplitLapDoesNotStop);
}

if (import.meta.main) {
    main();
}
