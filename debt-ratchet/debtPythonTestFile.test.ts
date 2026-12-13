#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPythonTestFile, isPythonTestMissing } from "./debtPythonTestFile.ts";
import { createPythonRepoWithFiles } from "./debtPythonTestFileTestHelpers.ts";

test("test_python_source_without_test_file_is_missing_a_test", () => {
    // temp repo with tool.py only
    const repoRoot = createPythonRepoWithFiles({ "tool.py": "x = 1\n" });
    // expect true
    assert.equal(isPythonTestMissing(`${repoRoot}/tool.py`, repoRoot), true);
});

test("test_python_test_file_beside_the_source_counts", () => {
    // add test_tool.py beside tool.py
    const repoRoot = createPythonRepoWithFiles({ "src/tool.py": "x = 1\n", "src/test_tool.py": "x = 1\n" });
    // expect false
    assert.equal(isPythonTestMissing(`${repoRoot}/src/tool.py`, repoRoot), false);
});

test("test_python_test_file_in_the_tests_folder_counts", () => {
    // add tests/test_tool.py in the repo root
    const repoRoot = createPythonRepoWithFiles({ "src/tool.py": "x = 1\n", "tests/test_tool.py": "x = 1\n" });
    // expect false
    assert.equal(isPythonTestMissing(`${repoRoot}/src/tool.py`, repoRoot), false);
});

test("test_blank_init_file_needs_no_test", () => {
    // write an empty __init__.py
    const repoRoot = createPythonRepoWithFiles({ "__init__.py": "" });
    // expect false
    assert.equal(isPythonTestMissing(`${repoRoot}/__init__.py`, repoRoot), false);
});

test("test_python_test_file_is_not_missing_a_test", () => {
    // temp repo with test_tool.py only
    const repoRoot = createPythonRepoWithFiles({ "test_tool.py": "x = 1\n" });
    // isPythonTestMissing of test_tool.py is false
    assert.equal(isPythonTestMissing(`${repoRoot}/test_tool.py`, repoRoot), false);
});

test("test_conftest_file_needs_no_test", () => {
    // write conftest.py
    const repoRoot = createPythonRepoWithFiles({ "conftest.py": "x = 1\n" });
    // expect false
    assert.equal(isPythonTestMissing(`${repoRoot}/conftest.py`, repoRoot), false);
});

test("test_file_with_the_test_helpers_first_line_needs_no_test", () => {
    // fakeData.py whose first line is # test-helpers
    const repoRoot = createPythonRepoWithFiles({ "fakeData.py": "# test-helpers\nx = 1\n" });
    // isPythonTestMissing is false
    assert.equal(isPythonTestMissing(`${repoRoot}/fakeData.py`, repoRoot), false);
});

test("test_spaces_after_the_test_helpers_marker_still_count", () => {
    // fakeData.py whose marker line ends with spaces
    const repoRoot = createPythonRepoWithFiles({ "fakeData.py": "# test-helpers   \nx = 1\n" });
    // isPythonTestMissing is false, as for the TypeScript marker
    assert.equal(isPythonTestMissing(`${repoRoot}/fakeData.py`, repoRoot), false);
});

test("test_marker_on_a_later_line_does_not_count", () => {
    // # test-helpers on line 2
    const repoRoot = createPythonRepoWithFiles({ "fakeData.py": "x = 1\n# test-helpers\n" });
    // isPythonTestMissing is true
    assert.equal(isPythonTestMissing(`${repoRoot}/fakeData.py`, repoRoot), true);
});

test("test_file_in_a_tests_folder_without_the_marker_needs_a_test", () => {
    // tests/testHelpers.py with no marker
    const repoRoot = createPythonRepoWithFiles({ "tests/testHelpers.py": "x = 1\n" });
    // isPythonTestMissing is true
    assert.equal(isPythonTestMissing(`${repoRoot}/tests/testHelpers.py`, repoRoot), true);
});

test("test_prefixed_python_file_is_a_test_file", () => {
    // a base name that starts with test_ and ends with .py
    assert.equal(isPythonTestFile("/r/test_a.py"), true);
});

test("test_test_prefix_in_folder_name_is_not_a_test_file", () => {
    // only the folder name starts with test_
    assert.equal(isPythonTestFile("/r/test_folder/a.py"), false);
});
