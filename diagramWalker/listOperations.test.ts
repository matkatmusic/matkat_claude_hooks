import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listCommonLines } from "./listCommon.ts";
import { removeListedLines } from "./listMinus.ts";
import { mergeLines } from "./listJoin.ts";
import { executeListProgram } from "./listOperationsTestHelpers.ts";

test("test_remove_listed_lines_keeps_the_lines_of_the_first_list_that_the_second_list_does_not_have", () => {
    assert.deepEqual(removeListedLines(["a", "b", "c"], ["b"]), ["a", "c"]);
});

test("test_remove_listed_lines_keeps_a_repeated_line_that_the_second_list_does_not_have", () => {
    assert.deepEqual(removeListedLines(["a", "a", "b"], ["b"]), ["a", "a"]);
});

test("test_remove_listed_lines_removes_one_line_for_each_equal_line_of_the_second_list", () => {
    assert.deepEqual(removeListedLines(["a", "a", "a", "b"], ["a"]), ["a", "a", "b"]);
});

test("test_remove_listed_lines_keeps_new_items_that_have_the_same_text_as_a_stuck_item", () => {
    const debtOfThisScan = ["f.py: long comment", "f.py: long comment", "f.py: long comment"];
    const stuckOfEarlierScan = ["f.py: long comment"];
    assert.deepEqual(removeListedLines(debtOfThisScan, stuckOfEarlierScan), ["f.py: long comment", "f.py: long comment"]);
});

test("test_list_common_lines_gives_each_line_no_more_often_than_the_second_list_has_it", () => {
    assert.deepEqual(listCommonLines(["a", "a", "a", "b"], ["a", "a"]), ["a", "a"]);
});

test("test_list_common_lines_gives_no_stale_line_when_the_scan_finds_fewer_items", () => {
    const stuckOfEarlierScans = ["f.py: long comment", "f.py: long comment", "f.py: long comment"];
    const debtOfLastScan = ["f.py: long comment"];
    assert.deepEqual(listCommonLines(stuckOfEarlierScans, debtOfLastScan), ["f.py: long comment"]);
});

test("test_list_common_lines_keeps_the_lines_of_the_first_list_that_the_second_list_has", () => {
    assert.deepEqual(listCommonLines(["a", "b", "c"], ["c", "a"]), ["a", "c"]);
});

test("test_merge_lines_puts_the_lines_of_each_list_one_after_the_other", () => {
    assert.deepEqual(mergeLines([["a", "b"], [], ["b", "c"]]), ["a", "b", "b", "c"]);
});

test("test_list_minus_program_prints_one_line_for_each_kept_line", () => {
    const run = executeListProgram("listMinus.ts", [["x.ts: a b", "y.ts: c"], ["y.ts: c"]]);
    assert.deepEqual([run.status, run.stdout], [0, "x.ts: a b\n"]);
});

test("test_list_minus_program_prints_nothing_for_two_empty_lists", () => {
    const run = executeListProgram("listMinus.ts", [[], []]);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_list_common_program_prints_the_lines_that_both_lists_have", () => {
    const run = executeListProgram("listCommon.ts", [["a", "b"], ["b", "c"]]);
    assert.deepEqual([run.status, run.stdout], [0, "b\n"]);
});

test("test_remove_listed_lines_counts_a_long_file_line_with_a_new_line_count_as_a_fixed_item", () => {
    const before = ["/r/a.ts: 942 lines, the limit is 150"];
    const after = ["/r/a.ts: 600 lines, the limit is 150"];
    assert.deepEqual(removeListedLines(before, after), before);
});

test("test_list_join_program_prints_each_line_of_each_list", () => {
    const run = executeListProgram("listJoin.ts", [["a"], ["b", "c"]]);
    assert.deepEqual([run.status, run.stdout], [0, "a\nb\nc\n"]);
});

test("test_list_join_program_with_no_list_prints_nothing", () => {
    const run = executeListProgram("listJoin.ts", []);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_list_minus_program_fails_when_it_does_not_get_two_lists", () => {
    const run = executeListProgram("listMinus.ts", [["a"]]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /Usage/);
});
