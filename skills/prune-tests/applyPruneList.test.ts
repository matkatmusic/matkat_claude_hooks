import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createApplyRepo, createPruneRecord, readRepoFile, executeApplyProgram } from "./applyTestHelpers.ts";

test("test_lines_of_the_range_get_the_mark_and_other_lines_stay", () => {
    // Step: indent stays after the mark, and the other lines do not change.
    const repoRoot = createApplyRepo({ "a.test.ts": "keep();\ntest('a', () => {\n    // step\n});\nkeep();\n" }, [createPruneRecord("a.test.ts", "a", 2, 4, "test('a'")]);
    const run = executeApplyProgram(repoRoot);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "keep();\n// test('a', () => {\n//     // step\n// });\nkeep();\n");
    assert.equal(run.stdout, "a.test.ts | a | r\nturned off 1 tests in 1 files\n");
});

test("test_crlf_ends_and_a_missing_last_newline_stay", () => {
    // Step: only the mark is added.
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', run);\r\nkeep();" }, [createPruneRecord("a.test.ts", "a", 1, 1, "test(")]);
    executeApplyProgram(repoRoot);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "// test('a', run);\r\nkeep();");
});

test("test_a_wrong_text_start_throws_and_no_file_changes", () => {
    // Step: the second file is wrong, so the first file also stays.
    const records = [createPruneRecord("a.test.ts", "a", 1, 1, "test("), createPruneRecord("b.test.ts", "b", 1, 1, "test(")];
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', run);\n", "b.test.ts": "other();\n" }, records);
    const run = executeApplyProgram(repoRoot);
    assert.match(run.stderr, /b\.test\.ts/);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "test('a', run);\n");
});

test("test_two_ranges_that_overlap_throw", () => {
    // Step: one line gets two marks when this passes.
    const records = [createPruneRecord("a.test.ts", "a", 1, 2, "test("), createPruneRecord("a.test.ts", "b", 2, 2, "}")];
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', () => {\n});\n" }, records);
    assert.match(executeApplyProgram(repoRoot).stderr, /a\.test\.ts/);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "test('a', () => {\n});\n");
});

test("test_an_already_commented_line_throws", () => {
    // Step: a column 0 mark inside the range stops the run.
    const text = "test('a', () => {\n// old\n});\n";
    const repoRoot = createApplyRepo({ "a.test.ts": text }, [createPruneRecord("a.test.ts", "a", 1, 3, "test(")]);
    assert.match(executeApplyProgram(repoRoot).stderr, /a\.test\.ts/);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), text);
});

test("test_a_range_after_the_last_line_throws", () => {
    // Step: the last newline is not a line.
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', run);\n" }, [createPruneRecord("a.test.ts", "a", 1, 2, "test(")]);
    assert.match(executeApplyProgram(repoRoot).stderr, /a\.test\.ts/);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "test('a', run);\n");
});

test("test_an_empty_line_gets_the_mark_without_a_space", () => {
    // Step: a space after the mark on an empty line is a style fault.
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', () => {\r\n\r\n});\n" }, [createPruneRecord("a.test.ts", "a", 1, 3, "test(")]);
    executeApplyProgram(repoRoot);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "// test('a', () => {\r\n//\r\n// });\n");
});

test("test_two_records_of_one_file_are_both_applied", () => {
    // Step: ranges that do not overlap count as two tests in one file.
    const records = [createPruneRecord("a.test.ts", "a", 1, 1, "test("), createPruneRecord("a.test.ts", "b", 2, 2, "test(")];
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', run);\ntest('b', run);\n" }, records);
    const run = executeApplyProgram(repoRoot);
    assert.match(run.stdout, /turned off 2 tests in 1 files/);
    assert.equal(readRepoFile(repoRoot, "a.test.ts"), "// test('a', run);\n// test('b', run);\n");
});

test("test_two_files_in_one_list_both_change", () => {
    // Step: the last line counts the tests and the files.
    const records = [createPruneRecord("a.test.ts", "a", 1, 1, "test("), createPruneRecord("b.test.ts", "b", 1, 1, "test(")];
    const repoRoot = createApplyRepo({ "a.test.ts": "test('a', run);\n", "b.test.ts": "test('b', run);\n" }, records);
    const run = executeApplyProgram(repoRoot);
    assert.match(run.stdout, /turned off 2 tests in 2 files/);
    assert.equal(readRepoFile(repoRoot, "b.test.ts"), "// test('b', run);\n");
});

test("test_an_empty_list_turns_off_nothing", () => {
    // Step: no prune record, no file.
    const repoRoot = createApplyRepo({}, []);
    assert.equal(executeApplyProgram(repoRoot).stdout, "turned off 0 tests in 0 files\n");
});
