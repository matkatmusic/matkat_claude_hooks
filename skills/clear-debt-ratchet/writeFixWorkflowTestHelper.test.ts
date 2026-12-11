import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createRepo, executeScript, getLogPath, runScript, writeDebtLog } from "./writeFixWorkflowTestHelper.ts";
import { assertMaxHelpersFails } from "./writeFixWorkflowTestHelperTestHelpers.ts";

test("test_the_second_argument_is_the_files_per_agent_of_the_copy", () => {
    const { run } = executeScript(["2", "3"], ["a.ts"]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readFileSync(JSON.parse(run.stdout).scriptPath, "utf8").includes("const filesPerAgent = 3\n"));
});

test("test_a_second_argument_of_zero_throws", () => {
    const { run } = executeScript(["2", "0"], ["a.ts"]);
    assert.notEqual(run.status, 0);
});

test("test_a_log_file_that_no_longer_exists_throws", () => {
    const repo = createRepo();
    const logPath = getLogPath(repo);
    writeDebtLog(logPath, ["gone.ts"]);
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /gone\.ts/);
});

test("test_a_path_with_a_double_quote_throws", () => {
    const { run } = executeScript(["1"], [`a"b.ts`]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /double quote/);
});

test("test_zero_fix_files_still_writes_a_copy", () => {
    const { run } = executeScript(["2"], []);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    assert.equal(printed.fixFileCount, 0);
    assert.ok(existsSync(printed.scriptPath));
});

test("test_maxHelpers_[]_fails", () => {
    assertMaxHelpersFails([]);
});

test("test_maxHelpers_[\"abc\"]_fails", () => {
    assertMaxHelpersFails(["abc"]);
});

test("test_maxHelpers_[\"0\"]_fails", () => {
    assertMaxHelpersFails(["0"]);
});

test("test_maxHelpers_[\"-1\"]_fails", () => {
    assertMaxHelpersFails(["-1"]);
});

test("test_maxHelpers_[\"1.5\"]_fails", () => {
    assertMaxHelpersFails(["1.5"]);
});
