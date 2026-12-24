import { expect, test } from "bun:test";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { addAttentionLines, readAttentionEntries } from "./attentionList.ts";
import { executeLeaveOut } from "./attentionListGoneTestHelpers.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { buildLogOfFile, createStartedRepo } from "./sortDebtTestHelpers.ts";

test("test_leaveOut_removes_an_entry_whose_debt_line_is_gone", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test"], "reason");
    executeLeaveOut(repo, ["/a.ts: No global variables"]);
    expect(readAttentionEntries(repo)).toEqual([]);
});

test("test_leaveOut_removes_each_entry_when_no_debt_is_left", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test"], "reason");
    executeLeaveOut(repo, []);
    expect(readAttentionEntries(repo)).toEqual([]);
});

test("test_leaveOut_keeps_a_true_entry_and_hides_its_line", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test"], "reason");
    const output = executeLeaveOut(repo, ["/a.ts: missing test"]);
    expect(readAttentionEntries(repo)).toEqual(["/a.ts\ttestDebt\treason"]);
    expect(output).not.toContain("/a.ts");
});

test("test_leaveOut_removes_only_the_gone_type_of_a_file", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test", "/a.ts: No global variables"], "reason");
    executeLeaveOut(repo, ["/a.ts: No global variables"]);
    expect(readAttentionEntries(repo)).toEqual(["/a.ts\ttopLevelFileDebt\treason"]);
});

test("test_leaveOut_keeps_entries_that_no_debt_line_gives", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: note"], "reason", WorkType.RenameLeftover);
    addAttentionLines(repo, ["/a.ts: a test fails"], "reason", WorkType.FailingTest);
    executeLeaveOut(repo, []);
    expect(readAttentionEntries(repo)).toEqual(["/a.ts\trenameLeftover\treason", "/a.ts\tfailingTest\treason"]);
});

test("test_leaveOut_keeps_a_by_hand_entry_while_its_bad_file_name_is_there", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a_b.ts: bad file name"], "reason", WorkType.FileNameByHand);
    executeLeaveOut(repo, ["/a_b.ts: bad file name", "/c.ts: missing test"]);
    expect(readAttentionEntries(repo)).toEqual(["/a_b.ts\tfileNameByHand\treason"]);
});

test("test_leaveOut_keeps_a_file_name_entry_when_the_scan_lists_no_file_names", () => {
    // This test file stands for a real file with a bad name.
    const repo = createStartedRepo();
    addAttentionLines(repo, [`${import.meta.path}: bad file name`], "reason");
    executeLeaveOut(repo, ["/c.ts: missing test"]);
    executeLeaveOut(repo, []);
    expect(readAttentionEntries(repo)).toEqual([`${import.meta.path}\tfileName\treason`]);
});

test("test_leaveOut_removes_a_file_name_entry_that_a_file_name_scan_lacks", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, [`${import.meta.path}: bad file name`], "reason");
    executeLeaveOut(repo, ["/b_c.ts: bad file name"]);
    expect(readAttentionEntries(repo)).toEqual([]);
});

test("test_leaveOut_removes_a_by_hand_entry_when_its_file_is_gone", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a_b.ts: bad file name"], "reason", WorkType.FileNameByHand);
    executeLeaveOut(repo, []);
    expect(readAttentionEntries(repo)).toEqual([]);
});

test("test_leaveOut_of_only_bad_file_names_keeps_the_entries_of_other_types", () => {
    // A file name scan lists no other debt, so it proves nothing about other types.
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test", "/gone_name.ts: bad file name"], "reason");
    executeLeaveOut(repo, ["/b_c.ts: bad file name"]);
    expect(readAttentionEntries(repo)).toEqual(["/a.ts\ttestDebt\treason"]);
});

test("test_sortDebt_removes_an_entry_whose_debt_line_is_gone", () => {
    const repo = createStartedRepo();
    addAttentionLines(repo, ["/a.ts: missing test"], "reason");
    sortDebtIntoQueues(repo, buildLogOfFile("/a.ts", ["No global variables"], 5, false), 10);
    expect(readAttentionEntries(repo)).toEqual([]);
});
