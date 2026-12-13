import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { getTestSnapshotPath } from "./lapState.ts";
import { createRepo } from "./renameDebtTestHelper.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";
import { getTwoPythonTests } from "./testGuardPythonTestHelpers.ts";
import { listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_removed_python_test_is_put_back", () => {
    const after = { "/repo/test_a.py": "def test_a():\n    assert True\n" };
    assert.deepEqual(listRestoredPaths({ "/repo/test_a.py": getTwoPythonTests() }, after), ["/repo/test_a.py"]);
});

test("test_a_new_skip_mark_is_put_back", () => {
    const after = { "/repo/test_a.py": `@pytest.mark.skip\n${getTwoPythonTests()}` };
    assert.deepEqual(listRestoredPaths({ "/repo/test_a.py": getTwoPythonTests() }, after), ["/repo/test_a.py"]);
});

test("test_a_commented_out_python_test_is_put_back", () => {
    const after = { "/repo/test_a.py": "def test_a():\n    assert True\n\n\n# def test_b():\n#     assert True\n" };
    assert.deepEqual(listRestoredPaths({ "/repo/test_a.py": getTwoPythonTests() }, after), ["/repo/test_a.py"]);
});

test("test_a_test_moved_to_another_test_file_is_kept", () => {
    const after = { "/repo/test_a.py": "def test_a():\n    assert True\n", "/repo/test_b.py": "def test_b():\n    assert True\n" };
    assert.deepEqual(listRestoredPaths({ "/repo/test_a.py": getTwoPythonTests() }, after), []);
});

test("test_a_skip_mark_from_before_changes_nothing", () => {
    const before = { "/repo/test_a.py": `@pytest.mark.skip\n${getTwoPythonTests()}` };
    assert.deepEqual(listRestoredPaths(before, { "/repo/test_a.py": `${before["/repo/test_a.py"]}\n# a new comment\n` }), []);
});

test("test_a_python_test_file_that_does_not_parse_is_put_back", () => {
    assert.deepEqual(listRestoredPaths({ "/repo/test_a.py": getTwoPythonTests() }, { "/repo/test_a.py": "def test_a(\n" }), ["/repo/test_a.py"]);
});

test("test_a_removed_test_function_outside_a_test_file_is_not_a_test", () => {
    assert.deepEqual(listRestoredPaths({ "/repo/a.py": "def test_connection():\n    pass\n" }, { "/repo/a.py": "" }), []);
});

test("test_the_snapshot_holds_python_test_files", () => {
    const repo = createRepo({});
    writeFileSync(`${repo}/test_a.py`, getTwoPythonTests());
    writeTestSnapshot(repo);
    assert.ok(readFileSync(getTestSnapshotPath(repo), "utf8").includes("test_a.py"));
});
