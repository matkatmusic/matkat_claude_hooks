#!/usr/bin/env bun
// A shared test that is turned off is not renamed, even when the file gets a new test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatScriptTests, listPathsAfterPythonTurnOff, listPathsAfterScriptTurnOff, listRestoredPaths } from "./testGuardTestHelpers.ts";

test("test_a_skipped_shared_test_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`test.skip("main", run);\n`), ["a.test.ts"]);
});

test("test_a_shared_test_skipped_with_it_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`it.skip("main", run);\n`), ["a.test.ts"]);
});

test("test_a_shared_test_with_a_skip_option_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`test("main", { skip: true }, run);\n`), ["a.test.ts"]);
});

test("test_a_shared_test_in_a_skipped_group_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`describe.skip("g", () => { test("main", run); });\n`), ["a.test.ts"]);
});

test("test_a_commented_out_shared_test_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`// test("main", run);\n`), ["a.test.ts"]);
});

test("test_a_block_commented_shared_test_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`/* test("main", run); */\n`), ["a.test.ts"]);
});

test("test_a_shared_python_test_with_a_skip_mark_is_flagged", () => {
    assert.deepEqual(listPathsAfterPythonTurnOff("@pytest.mark.skip\ndef test_main():\n    pass\n\n\n"), ["test_a.py"]);
});

test("test_a_shared_python_test_with_a_fail_mark_is_flagged", () => {
    assert.deepEqual(listPathsAfterPythonTurnOff("@pytest.mark.xfail\ndef test_main():\n    pass\n\n\n"), ["test_a.py"]);
});

test("test_a_shared_python_test_that_skips_itself_is_flagged", () => {
    assert.deepEqual(listPathsAfterPythonTurnOff("def test_main():\n    pytest.skip()\n\n\n"), ["test_a.py"]);
});

test("test_a_commented_out_shared_python_test_is_flagged", () => {
    assert.deepEqual(listPathsAfterPythonTurnOff("# def test_main():\n#     pass\n\n\n"), ["test_a.py"]);
});

test("test_a_shared_test_skipped_under_a_new_title_is_flagged", () => {
    assert.deepEqual(listPathsAfterScriptTurnOff(`test.skip("main for later", run);\n`), ["a.test.ts"]);
});

test("test_a_shared_test_skipped_in_a_renamed_file_is_flagged", () => {
    // the skipped test is in the new path
    const before = { "old-a.test.ts": formatScriptTests(["main", "a1"]), "old-b.test.ts": formatScriptTests(["main"]) };
    const after = { "oldA.test.ts": `test.skip("main", run);\n${formatScriptTests(["a1", "new"])}`, "old-b.test.ts": formatScriptTests(["main"]) };
    assert.ok(listRestoredPaths(before, after).includes("old-a.test.ts"));
});
