// The comment join of a Python file joins wrapped `#` runs and nothing else.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { relative } from "node:path";
import { listOverCapLines } from "./reflowReport.ts";
import { buildWordsAtLimit } from "./reflowReportTestHelpers.ts";
import { applyReflowToSource } from "./reflowSource.ts";
import { assertJoinKeepsParse } from "./reflowStrings.ts";
import { assertPythonFileIsKept, createPythonFile, readJoinedPythonText } from "./reflowPythonTestHelpers.ts";

test("test_wrapped_python_comment_is_joined", () => {
    const path = createPythonFile(["# The total is the sum", "# of all orders.", "x = 1", ""]);
    assert.equal(readJoinedPythonText(path), "# The total is the sum of all orders.\nx = 1\n");
});

test("test_a_relative_python_path_is_joined", () => {
    const path = relative(process.cwd(), createPythonFile(["# The total is the sum", "# of all orders.", ""]));
    assert.equal(readJoinedPythonText(path), "# The total is the sum of all orders.\n");
});

test("test_commented_out_python_is_not_changed", () => {
    assertPythonFileIsKept(["x = 1", "# total += price", "# print(total)", ""]);
});

test("test_python_string_text_is_not_changed_by_comment_join", () => {
    assertPythonFileIsKept(["text = \"\"\"", "# one line", "# two line", "// one line", "// two line", "/* one line", "   two line */", "\"\"\"", ""]);
});

test("test_python_trailing_and_double_hash_comments_are_not_joined", () => {
    assertPythonFileIsKept(["x = 1  # the first", "y = 2  # the second", "## the third", "## the fourth", ""]);
});

test("test_inline_script_block_is_not_changed", () => {
    assertPythonFileIsKept(["# /// script", "# requires-python = \">=3.12\"", "# dependencies = [", "#     \"requests\",", "# ]", "# ///", ""]);
});

test("test_test_helpers_first_line_is_not_joined", () => {
    assertPythonFileIsKept(["# test-helpers", "# The total is the sum.", ""]);
});

test("test_python_file_that_does_not_parse_is_not_changed", () => {
    assertPythonFileIsKept(["def getBroken(", "# The total is the sum", "# of all orders.", ""]);
});

test("test_long_python_comment_is_counted", () => {
    const { runs } = applyReflowToSource(`x = 1\n# ${buildWordsAtLimit()}\n`, "a.py");
    assert.deepEqual(listOverCapLines({ path: "a.py", runs }).lines, [2]);
});

test("test_python_commented_out_return_lines_are_not_joined", () => {
    assertPythonFileIsKept(["# return total + tax", "# return count - 1", ""]);
});

test("test_python_commented_out_one_line_if_is_not_joined", () => {
    assertPythonFileIsKept(["# if ready: send()", "# if done: close()", ""]);
});

test("test_python_code_that_only_the_parser_finds_is_not_joined", () => {
    assertPythonFileIsKept(["items = []", "# items[0].reset()", "# items[1].reset()", ""]);
});

test("test_python_join_that_changes_the_tree_throws", () => {
    function assertChangedJoin(): void {
        assertJoinKeepsParse("a.py", "x = 1\n", "x = 2\n");
    }
    assert.throws(assertChangedJoin, /breaks the parse/);
});
