// The comment rules differ between Python and the other languages.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { isNewRunBody, isProseRun, listPythonCommentLineIndexes, matchCommentLine } from "./reflowLanguage.ts";
import { containsPythonCodeLine,isNewRunBody, isProseRun, listPythonCodeLineIndexes, listPythonCommentLineIndexes, matchCommentLine } from "./reflowLanguage.ts";

test("test_parser_code_lines_of_a_python_file_are_listed", () => {
    assert.deepEqual([...listPythonCodeLineIndexes(["items = []", "# items[0].reset()"], new Set([1]))], [1]);
});

test("test_a_todo_note_is_not_asked_of_the_parser", () => {
    assert.deepEqual([...listPythonCodeLineIndexes(["total = 0", "# TODO: total = 1"], new Set([1]))], []);
});

test("test_a_script_block_line_is_not_asked_of_the_parser", () => {
    assert.deepEqual([...listPythonCodeLineIndexes(["# /// script", "# total = 1", "# ///"], new Set([0, 1, 2]))], []);
});

test("test_a_code_line_is_found_inside_a_line_range", () => {
    assert.equal(containsPythonCodeLine(new Set([2]), 1, 2), true);
    assert.equal(containsPythonCodeLine(new Set([2]), 3, 4), false);
});

test("test_a_hash_line_is_a_comment_line_only_for_python", () => {
    assert.ok(matchCommentLine("# one", true));
    assert.equal(matchCommentLine("# one", false), null);
});

test("test_a_python_directive_starts_a_new_run_only_for_python", () => {
    assert.equal(isNewRunBody("noqa", true), true);
    assert.equal(isNewRunBody("noqa", false), false);
});

test("test_python_code_is_not_a_prose_run_for_python", () => {
    assert.equal(isProseRun(["x = 1"], true), false);
    assert.equal(isProseRun(["x = 1"], false), true);
});

test("test_comment_line_indexes_are_listed_only_for_a_python_path", () => {
    assert.deepEqual([...listPythonCommentLineIndexes("a.py", ["x = 1", "# one"])], [1]);
    assert.deepEqual([...listPythonCommentLineIndexes("a.ts", ["x = 1", "# one"])], []);
});
