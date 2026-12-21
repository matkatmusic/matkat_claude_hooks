// The program that applies the names that agents picked for groups of files with one shared new name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync } from "node:fs";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { createClashingRepo, executePicks, listFileNames, readExampleStem } from "./applyFileNamePicksTestHelpers.ts";

test("test_picked_names_are_applied_with_test_files_and_imports", () => {
    // Scenario: a_b.ts has a test file and an importer. The test file and the import follow the picked name.
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "aBParse" }, { path: `${repo}/a-b.ts`, newStem: "aBPrint" }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listFileNames(repo), ["aBParse.test.ts", "aBParse.ts", "aBPrint.ts", "importer.ts"]);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./aBParse.ts";\n`);
});

test("test_a_taken_name_is_rejected_and_nothing_changes", () => {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "importer" }, { path: `${repo}/a-b.ts`, newStem: "aBPrint" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /already taken/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
});

test("test_a_name_that_breaks_the_naming_rule_is_rejected", () => {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "a_b2" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /naming rule/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
});

test("test_the_example_of_a_refused_stem_is_accepted_as_the_next_pick", () => {
    const repo = createRepo({ "a_b.ts": "" });
    // pick a stem that breaks the rule
    const refusal = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "dropbox_sync" }]);
    assert.notEqual(refusal.status, 0);
    // the refusal is one line, with no source listing
    assert.equal(refusal.stderr.trim().split("\n").length, 1);
    // the example stem of the refusal is picked next
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: readExampleStem(refusal.stderr) }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(listFileNames(repo), ["dropboxSync.ts"]);
});

test("test_the_example_of_a_refused_python_stem_is_accepted_as_the_next_pick", () => {
    const repo = createRepo({ "aB.py": "" });
    const refusal = executePicks(repo, [{ path: `${repo}/aB.py`, newStem: "dropbox_sync" }]);
    assert.notEqual(refusal.status, 0);
    const run = executePicks(repo, [{ path: `${repo}/aB.py`, newStem: readExampleStem(refusal.stderr) }]);
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(readdirSync(repo).sort(), [".git", "dropboxSync.py"]);
});

test("test_a_python_stem_with_the_test_prefix_that_breaks_the_rule_gets_no_example_with_the_prefix", () => {
    const repo = createRepo({ "aB.py": "" });
    // pick test_a_b: the program adds test_, and the stem breaks the rule
    const refusal = executePicks(repo, [{ path: `${repo}/aB.py`, newStem: "test_a_b" }]);
    assert.notEqual(refusal.status, 0);
    assert.equal(refusal.stderr.includes(" -> "), false);
    assert.deepEqual(readdirSync(repo).sort(), [".git", "aB.py"]);
});

test("test_a_stem_with_no_correct_form_is_refused_in_one_line_without_an_example", () => {
    for (const newStem of ["", "123", "___"]) {
        const repo = createRepo({ "a_b.ts": "" });
        // pick a stem that no rule-following stem comes from
        const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem }]);
        assert.notEqual(run.status, 0);
        assert.equal(run.stderr.trim().split("\n").length, 1);
        assert.equal(run.stderr.includes(" -> "), false);
        assert.deepEqual(listFileNames(repo), ["a_b.ts"]);
    }
});

test("test_the_same_pick_for_two_files_is_rejected", () => {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "aBParse" }, { path: `${repo}/a-b.ts`, newStem: "aBParse" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /same new name/);
    assert.deepEqual(listFileNames(repo), ["a-b.ts", "a_b.test.ts", "a_b.ts", "importer.ts"]);
});

test("test_a_picked_python_name_keeps_the_test_prefix", () => {
    // repo with aB.py, a_B.py (a_B.py becomes aB.py, so they clash) and test_aB.py
    const repo = createRepo({ "aB.py": "", "a_B.py": "", "test_aB.py": "" });
    // pick parseA for aB.py and printA for a_B.py
    const run = executePicks(repo, [{ path: `${repo}/aB.py`, newStem: "parseA" }, { path: `${repo}/a_B.py`, newStem: "printA" }]);
    assert.equal(run.status, 0, run.stderr);
    // the files are parseA.py, test_parseA.py, printA.py
    assert.deepEqual(readdirSync(repo).sort(), [".git", "parseA.py", "printA.py", "test_parseA.py"]);
});

test("test_a_picked_python_stem_with_the_test_prefix_is_rejected", () => {
    const repo = createRepo({ "a_B.py": "" });
    // pick test_x
    const run = executePicks(repo, [{ path: `${repo}/a_B.py`, newStem: "test_x" }]);
    // status is not 0 and no file name changes
    assert.notEqual(run.status, 0);
    assert.deepEqual(readdirSync(repo).sort(), [".git", "a_B.py"]);
});

test("test_the_program_prints_each_leftover_line_for_the_repair_agent", () => {
    // const repo = createRepo({ "a_b.ts": "", "run.txt": "bun a_b.ts\n" });
    const repo = createRepo({ "a_b.ts": "", "run.txt": "bun ./a_b\n" });
    const run = executePicks(repo, [{ path: `${repo}/a_b.ts`, newStem: "aBParse" }]);
    assert.equal(run.status, 0, run.stderr);
    // assert.deepEqual(JSON.parse(run.stdout).leftoverLines, ["leftover: run.txt:1: bun a_b.ts"]);
    assert.deepEqual(JSON.parse(run.stdout).leftoverLines, ["leftover: run.txt:1: bun ./a_b"]);
});

test("test_the_program_names_each_old_python_module", () => {
    // a Python file gets a picked name
    const repo = createRepo({ "a_B.py": "" });
    const run = executePicks(repo, [{ path: `${repo}/a_B.py`, newStem: "printA" }]);
    assert.equal(run.status, 0, run.stderr);
    // the repair agent gets the old module name
    assert.deepEqual(JSON.parse(run.stdout).oldPythonStems, ["a_B"]);
});

test("test_a_pick_for_a_missing_file_is_rejected", () => {
    const repo = createClashingRepo();
    const run = executePicks(repo, [{ path: `${repo}/none.ts`, newStem: "aBParse" }]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /does not exist/);
});
