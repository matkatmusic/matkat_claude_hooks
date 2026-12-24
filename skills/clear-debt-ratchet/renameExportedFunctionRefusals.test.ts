// The rename program prints one line for a refusal on purpose. Other errors keep their stack.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { createRenamedFixture, executeRenameProgram, getTakenNamesText, containsSourceListingLine as hasSourceListingLine, listErrorLines } from "./renameExportedFunctionTestHelpers.ts";
// listErrorLines and hasSourceListingLine moved to renameExportedFunctionTestHelpers.ts.

test("test_a_name_without_an_allowed_verb_prints_one_line_and_exits_with_1", () => {
    const { repo } = createRenamedFixture();
    // c.ts exports getValue, so only the new name is wrong.
    const run = executeRenameProgram(repo, ["c.ts", "getValue", "valueOfThing"]);
    // The program exits with 1 and prints one line on stderr.
    assert.equal(run.status, 1, run.stderr);
    assert.equal(listErrorLines(run).length, 1, run.stderr);
});

test("test_a_refused_name_line_names_the_new_name_the_reason_and_the_verb_list", () => {
    const { repo } = createRenamedFixture();
    const run = executeRenameProgram(repo, ["c.ts", "getValue", "valueOfThing"]);
    // The line has the new name, the reason, and the file the verb list comes from.
    assert.ok(run.stderr.includes("valueOfThing"), run.stderr);
    assert.ok(run.stderr.includes("does not start with a verb"), run.stderr);
    assert.ok(run.stderr.includes("eslint.config.js"), run.stderr);
    // The line has no source listing.
    assert.equal(hasSourceListingLine(run), false, run.stderr);
});

test("test_a_refused_name_keeps_stdout_empty", () => {
    const { repo } = createRenamedFixture();
    const run = executeRenameProgram(repo, ["c.ts", "getValue", "valueOfThing"]);
    // The error text does not go to stdout.
    assert.equal(run.stdout, "");
});

test("test_a_name_the_file_already_has_prints_one_line_and_exits_with_1", () => {
    const { repo } = createRenamedFixture();
    // g.ts already has a value named readValue.
    const run = executeRenameProgram(repo, ["g.ts", "getValue", "readValue"]);
    assert.equal(run.status, 1, run.stderr);
    assert.equal(listErrorLines(run).length, 1, run.stderr);
    assert.ok(run.stderr.includes("readValue"), run.stderr);
    assert.ok(run.stderr.includes("already has the name"), run.stderr);
    assert.equal(hasSourceListingLine(run), false, run.stderr);
    // The file does not change.
    assert.equal(readRepoFile(repo, "g.ts"), getTakenNamesText());
});

test("test_a_name_the_file_does_not_export_prints_one_line_and_exits_with_1", () => {
    const { repo } = createRenamedFixture();
    const run = executeRenameProgram(repo, ["c.ts", "getMissing", "readValue"]);
    assert.equal(run.status, 1, run.stderr);
    assert.equal(listErrorLines(run).length, 1, run.stderr);
    assert.ok(run.stderr.includes("getMissing"), run.stderr);
});

test("test_a_file_path_that_does_not_exist_still_throws_with_its_stack", () => {
    const { repo } = createRenamedFixture();
    // The refusal catch does not hide this error.
    const run = executeRenameProgram(repo, ["missing.ts", "getValue", "readValue"]);
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("ENOENT"), run.stderr);
    assert.ok(hasSourceListingLine(run), run.stderr);
});

test("test_missing_arguments_still_throw_with_their_stack", () => {
    const { repo } = createRenamedFixture();
    const run = executeRenameProgram(repo, []);
    assert.notEqual(run.status, 0);
    assert.ok(hasSourceListingLine(run), run.stderr);
});

// The program renames nested functions now.
// test("test_a_python_nested_function_prints_one_line_and_exits_with_1", () => {
//     const repo = createRepo({ "mod.py": "def outer():\n    def inner():\n        return 1\n    return inner()\n" });
//     const run = executeRenameProgram(repo, ["mod.py", "inner", "readInner"]);
//     assert.equal(run.status, 1, run.stderr);
//     assert.equal(listErrorLines(run).length, 1, run.stderr);
//     assert.ok(run.stderr.includes("exports no function inner"), run.stderr);
//     assert.equal(run.stderr.includes("Traceback"), false, run.stderr);
// });

test("test_a_python_method_of_a_class_with_a_base_prints_one_line_and_exits_with_1", () => {
    // const repo = createRepo({ "mod.py": "class Box:\n    def openLid(self):\n        return 1\n" });
    const repo = createRepo({ "mod.py": "class Box(Base):\n    def openLid(self):\n        return 1\n" });
    const run = executeRenameProgram(repo, ["mod.py", "openLid", "readLid"]);
    assert.equal(run.status, 1, run.stderr);
    assert.equal(listErrorLines(run).length, 1, run.stderr);
    // assert.ok(run.stderr.includes("exports no function openLid"), run.stderr);
    assert.ok(run.stderr.includes("has a base class that can use openLid"), run.stderr);
    assert.equal(run.stderr.includes("Traceback"), false, run.stderr);
});

test("test_a_python_name_that_is_taken_prints_one_line_and_exits_with_1", () => {
    const repo = createRepo({ "mod.py": "def userCheck():\n    return 1\n\nvalidateUser = 2\n" });
    const run = executeRenameProgram(repo, ["mod.py", "userCheck", "validateUser"]);
    assert.equal(run.status, 1, run.stderr);
    assert.equal(listErrorLines(run).length, 1, run.stderr);
    assert.ok(run.stderr.includes("already has the name validateUser"), run.stderr);
});
