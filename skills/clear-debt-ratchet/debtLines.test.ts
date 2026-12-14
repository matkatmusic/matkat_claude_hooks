import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listDebtLines, listDebtMessages } from "./debtLines.ts";
// import { LapActionName } from "./lapAction.ts";
// import { assertActionAfterLines, buildLog, buildLogOfLines } from "./debtLinesTestHelpers.ts";
import { buildLog, buildLogOfLines } from "./debtLinesTestHelpers.ts";

test("test_each_debt_entry_gives_one_sorted_line", () => {
    // One eslint entry, one long comment line, one missing test; a clean file gives nothing.
    assert.deepEqual(listDebtLines(buildLog(10)), ["/b.ts: missing test", "/b.ts:3: bad name", "/b.ts:7: long comment"]);
});

test("test_line_count_does_not_change_the_debt_lines", () => {
    // The same debt in a longer file gives the same list.
    assert.deepEqual(listDebtLines(buildLog(10)), listDebtLines(buildLog(99)));
});

test("test_same_debt_on_a_different_line_is_not_the_same_list", () => {
    // Setup: the one entry moves one line down.
    const before = listDebtLines(buildLogOfLines([3]));
    const after = listDebtLines(buildLogOfLines([4]));
    // Verification: file and message are the same, the line is not.
    assert.deepEqual(listDebtMessages(after), listDebtMessages(before));
    assert.notDeepEqual(after, before);
});

test("test_two_entries_with_the_same_message_stay_two_lines", () => {
    // Verification: both are in the list.
    assert.deepEqual(listDebtMessages(listDebtLines(buildLogOfLines([7, 9]))), ["/b.ts: bad name", "/b.ts: bad name"]);
});

// selectLapAction is turned off: runState.ts and selectDebtBlock.ts hold the stop rule now.
// test("test_same_entries_on_the_same_lines_stop", () => {
//     assertActionAfterLines([3, 5], [5, 3], LapActionName.Stop);
// });
//
// test("test_one_entry_on_a_new_line_starts_the_lap", () => {
//     assertActionAfterLines([3], [4], LapActionName.Fix);
// });
//
// test("test_one_fixed_and_one_new_entry_with_the_same_message_start_the_lap", () => {
//     assertActionAfterLines([3, 5], [5, 9], LapActionName.Fix);
// });
//
// test("test_one_entry_less_starts_the_lap", () => {
//     assertActionAfterLines([3, 5], [3], LapActionName.Fix);
// });
