import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { listNewFailingTests } from "./listNewFailingTests.ts";

test("test_list_new_failing_tests_ignores_a_changed_file_name", () => {
    // the same test name fails under a different file name at the end
    const newLines = listNewFailingTests(["test_new.py: test_a"], ["test_old.py: test_a"]);
    // the test is not new
    assert.deepEqual(newLines, []);
});

test("test_list_new_failing_tests_gives_the_end_line_of_a_new_test_name", () => {
    // the start list lacks test_b
    const newLines = listNewFailingTests(["test_new.py: test_b"], ["test_old.py: test_a"]);
    // the line keeps its end file name
    assert.deepEqual(newLines, ["test_new.py: test_b"]);
});

test("test_list_new_failing_tests_removes_one_end_line_for_each_start_line", () => {
    // two end lines share one test name and one start line has that name
    const newLines = listNewFailingTests(["test_first.py: test_a", "test_second.py: test_a"], ["test_old.py: test_a"]);
    // one end line stays
    assert.deepEqual(newLines, ["test_second.py: test_a"]);
});

test("test_list_new_failing_tests_gives_no_line_for_empty_lists", () => {
    // two empty lists
    const newLines = listNewFailingTests([], []);
    // no line is new
    assert.deepEqual(newLines, []);
});
