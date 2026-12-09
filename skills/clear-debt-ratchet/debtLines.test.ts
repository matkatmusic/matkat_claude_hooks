import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listDebtLines, listDebtMessages } from "./debtLines.ts";
import { LapActionName, selectLapAction } from "./lapAction.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

function buildLog(lineCount: number): DebtLog {
    const detail = { eslintLines: [3], eslintMessages: [{ line: 3, column: 1, message: "bad name" }], longCommentLines: [7], lineCount, missingTest: true };
    const cleanDetail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount, missingTest: false };
    return { files: { "/b.ts": 3, "/a.ts": 0 }, total: 3, details: { "/b.ts": detail, "/a.ts": cleanDetail } };
}

// A log with the same message on each given line of /b.ts.
function buildLogOfLines(lines: number[]): DebtLog {
    const log = buildLog(10);
    const eslintMessages = [];
    for (const line of lines)
        eslintMessages.push({ line, column: 1, message: "bad name" });
    log.details["/b.ts"] = { ...log.details["/b.ts"], eslintMessages, longCommentLines: [], missingTest: false };
    return log;
}

function assertEachDebtEntryGivesOneSortedLine(): void {
    // One eslint entry, one long comment line, one missing test; a clean file gives nothing.
    assert.deepEqual(listDebtLines(buildLog(10)), ["/b.ts: missing test", "/b.ts:3: bad name", "/b.ts:7: long comment"]);
    // assert.deepEqual(listDebtLines(buildLog(10)), ["/b.ts: bad name", "/b.ts: long comment", "/b.ts: missing test"]);
}

function assertSameDebtOnADifferentLineIsNotTheSameList(): void {
    // Setup: the one entry moves one line down.
    const before = listDebtLines(buildLogOfLines([3]));
    const after = listDebtLines(buildLogOfLines([4]));
    // Verification: file and message are the same, the line is not.
    assert.deepEqual(listDebtMessages(after), listDebtMessages(before));
    assert.notDeepEqual(after, before);
}

function assertTwoEntriesWithTheSameMessageStayTwoLines(): void {
    // Verification: both are in the list.
    assert.deepEqual(listDebtMessages(listDebtLines(buildLogOfLines([7, 9]))), ["/b.ts: bad name", "/b.ts: bad name"]);
}

function assertLineCountDoesNotChangeTheDebtLines(): void {
    // The same debt in a longer file gives the same list.
    assert.deepEqual(listDebtLines(buildLog(10)), listDebtLines(buildLog(99)));
}

// The action of a call when the last lap started with other debt entry lines.
function assertActionAfterLines(lastLines: number[], lines: number[], action: LapActionName): void {
    const state = buildLapState({ lapCount: 1, lastLapDebtLines: listDebtLines(buildLogOfLines(lastLines)) });
    const facts = buildLapFacts({ debtLines: listDebtLines(buildLogOfLines(lines)) });
    assert.equal(selectLapAction(facts, state).action, action);
}

function main(): void {
    test("test_each_debt_entry_gives_one_sorted_line", assertEachDebtEntryGivesOneSortedLine);
    test("test_line_count_does_not_change_the_debt_lines", assertLineCountDoesNotChangeTheDebtLines);
    test("test_same_debt_on_a_different_line_is_not_the_same_list", assertSameDebtOnADifferentLineIsNotTheSameList);
    test("test_two_entries_with_the_same_message_stay_two_lines", assertTwoEntriesWithTheSameMessageStayTwoLines);
    test("test_same_entries_on_the_same_lines_stop", assertActionAfterLines.bind(null, [3, 5], [5, 3], LapActionName.Stop));
    test("test_one_entry_on_a_new_line_starts_the_lap", assertActionAfterLines.bind(null, [3], [4], LapActionName.Fix));
    test("test_one_fixed_and_one_new_entry_with_the_same_message_start_the_lap", assertActionAfterLines.bind(null, [3, 5], [5, 9], LapActionName.Fix));
    test("test_one_entry_less_starts_the_lap", assertActionAfterLines.bind(null, [3, 5], [3], LapActionName.Fix));
}

if (import.meta.main) {
    main();
}
