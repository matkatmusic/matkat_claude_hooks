// recordTypeBaseline.ts is the run start program of the sketch loop.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { listFileHashes } from "./fileHashes.ts";
import { PythonRunner } from "./pythonTestCommands.ts";
import { listMissingToolLines } from "./recordTypeBaseline.ts";
import { getStartTestsPath, readRunState } from "./runState.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { listChangedPaths } from "./testGuardChangedFiles.ts";
// import { createCheck, createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

// Turned off: the sketch has no "left for you" count.
// test("test_workflow_counts_the_baseline_left_for_you_lines", async () => {
//     // a baseline answer with one left for you line, and a run that ends at once
//     const baseline = { typeErrorsBeforeRunCount: 0, leftForYouCount: 1 };
//     const run = await executeLoopWorkflow({ "program:recordTypeBaseline": [baseline], "program:startLap": [createLap("done")], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] });
//     assert.equal(run.report.leftForYouCount, 1);
// });

test("test_python_files_with_no_pyright_give_one_missing_tool_line", () => {
    assert.equal(listMissingToolLines(["a.py"], false, {}).length, 1);
    assert.deepEqual(listMissingToolLines(["a.py"], true, {}), []);
    assert.deepEqual(listMissingToolLines([], false, {}), []);
});

test("test_a_folder_that_names_pytest_with_no_pytest_gives_one_missing_tool_line", () => {
    const lines = listMissingToolLines(["a.py"], true, { "/r": PythonRunner.PytestMissing, "/r/lib": PythonRunner.Plain });
    assert.equal(lines.length, 1);
    assert.ok(lines[0].startsWith("/r "));
});

test("test_the_run_start_stores_the_hashes_and_the_test_texts", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export {};\n");
    const run = spawnSync("bun", [`${import.meta.dirname}/recordTypeBaseline.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    // No path differs: the program writes nothing that counts as a code change after it takes the hashes.
    assert.deepEqual(listChangedPaths(readRunState(repo).startFileHashes, listFileHashes(repo)), []);
    assert.equal(existsSync(getStartTestsPath(repo)), true);
});
