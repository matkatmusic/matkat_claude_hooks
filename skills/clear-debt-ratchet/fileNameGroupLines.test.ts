// The name group lines of renameDebtFiles.ts are read, and a log with only file names is rejected.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listFileNameGroups, validateFileNamesAreRenamed } from "./fileNameGroupLines.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

function createLog(isFileNameLayer: boolean): DebtLog {
    return { files: {}, total: 0, details: {}, isFileNameLayer };
}

function createGroupLine(newPath: string): string {
    return `name group: ${JSON.stringify({ newPaths: [newPath], listedPaths: [] })}`;
}

function assertListReturnsNothingForEmptyOutput(): void {
    // Step: read an empty output.
    const groups = listFileNameGroups("");
    // Step: expect no group.
    assert.deepEqual(groups, []);
}

function assertListReadsOneGroupLine(): void {
    // Step: read an output with one group line.
    const groups = listFileNameGroups(createGroupLine("a.ts"));
    // Step: expect the one group.
    assert.deepEqual(groups, [{ newPaths: ["a.ts"], listedPaths: [] }]);
}

function assertListSkipsLinesWithoutThePrefix(): void {
    // Step: build an output with plain lines around a group line.
    const output = `renamed 1 file\n${createGroupLine("a.ts")}\ndone`;
    // Step: read the groups.
    const groups = listFileNameGroups(output);
    // Step: expect only the group line.
    assert.equal(groups.length, 1);
}

function assertListReadsTwoGroupLinesInOrder(): void {
    // Step: read an output with two group lines.
    const groups = listFileNameGroups(`${createGroupLine("a.ts")}\n${createGroupLine("c.ts")}`);
    // Step: expect the groups in the order of the lines.
    assert.equal(groups[0].newPaths[0], "a.ts");
    assert.equal(groups[1].newPaths[0], "c.ts");
}

function readGroupLineWithBadJson(): void {
    listFileNameGroups("name group: not json");
}

function assertListThrowsOnGroupLineWithBadJson(): void {
    // Step: expect the read of a group line that holds no JSON to throw.
    assert.throws(readGroupLineWithBadJson);
}

function validateOnlyFileNamesWithNoGroup(): void {
    validateFileNamesAreRenamed({ log: createLog(true), logPath: "/log.json" }, []);
}

function assertValidateThrowsWhenOnlyFileNamesRemainAndNoGroup(): void {
    // Step: expect a throw that names the log path.
    assert.throws(validateOnlyFileNamesWithNoGroup, /\/log\.json/);
}

function validateMoreThanFileNamesWithNoGroup(): void {
    validateFileNamesAreRenamed({ log: createLog(false), logPath: "/log.json" }, []);
}

function assertValidatePassesWhenLogHoldsMoreThanFileNames(): void {
    // Step: expect no throw with no group.
    assert.doesNotThrow(validateMoreThanFileNamesWithNoGroup);
}

function validateOnlyFileNamesWithOneGroup(): void {
    validateFileNamesAreRenamed({ log: createLog(true), logPath: "/log.json" }, [{ newPaths: ["a.ts"], listedPaths: [] }]);
}

function assertValidatePassesWhenAGroupExists(): void {
    // Step: expect no throw.
    assert.doesNotThrow(validateOnlyFileNamesWithOneGroup);
}

test("test_listFileNameGroups_returns_nothing_for_empty_output", assertListReturnsNothingForEmptyOutput);
test("test_listFileNameGroups_reads_one_group_line", assertListReadsOneGroupLine);
test("test_listFileNameGroups_skips_lines_without_the_prefix", assertListSkipsLinesWithoutThePrefix);
test("test_listFileNameGroups_reads_two_group_lines_in_order", assertListReadsTwoGroupLinesInOrder);
test("test_listFileNameGroups_throws_on_a_group_line_with_bad_json", assertListThrowsOnGroupLineWithBadJson);
test("test_validateFileNamesAreRenamed_throws_when_only_file_names_remain_and_no_group", assertValidateThrowsWhenOnlyFileNamesRemainAndNoGroup);
test("test_validateFileNamesAreRenamed_passes_when_the_log_holds_more_than_file_names", assertValidatePassesWhenLogHoldsMoreThanFileNames);
test("test_validateFileNamesAreRenamed_passes_when_a_group_exists", assertValidatePassesWhenAGroupExists);
