import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createRepo, executeScript, getLogPath, runScript, writeDebtLog } from "./writeFixWorkflowTestHelper.ts";

function assertSecondArgumentIsFilesPerAgentOfCopy(): void {
    const { run } = executeScript(["2", "3"], ["a.ts"]);
    assert.equal(run.status, 0, run.stderr);
    assert.ok(readFileSync(JSON.parse(run.stdout).scriptPath, "utf8").includes("const filesPerAgent = 3\n"));
}

function assertSecondArgumentOfZeroThrows(): void {
    const { run } = executeScript(["2", "0"], ["a.ts"]);
    assert.notEqual(run.status, 0);
}

function assertLogFileThatNoLongerExistsThrows(): void {
    const repo = createRepo();
    const logPath = getLogPath(repo);
    writeDebtLog(logPath, ["gone.ts"]);
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /gone\.ts/);
}

function assertPathWithDoubleQuoteThrows(): void {
    const { run } = executeScript(["1"], [`a"b.ts`]);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /double quote/);
}

function assertZeroFixFilesStillWritesCopy(): void {
    const { run } = executeScript(["2"], []);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    assert.equal(printed.fixFileCount, 0);
    assert.ok(existsSync(printed.scriptPath));
}

function buildMaxHelpersFailureAssertion(scriptArguments: string[]): () => void {
    function assertMaxHelpersFails(): void {
        const { run } = executeScript(scriptArguments, ["a.ts"]);
        assert.notEqual(run.status, 0);
        assert.equal(run.stdout, "");
    }
    return assertMaxHelpersFails;
}

function registerMaxHelpersTests(): void {
    for (const scriptArguments of [[], ["abc"], ["0"], ["-1"], ["1.5"]])
        test(`test_maxHelpers_${JSON.stringify(scriptArguments)}_fails`, buildMaxHelpersFailureAssertion(scriptArguments));
}

function main(): void {
    test("test_the_second_argument_is_the_files_per_agent_of_the_copy", assertSecondArgumentIsFilesPerAgentOfCopy);
    test("test_a_second_argument_of_zero_throws", assertSecondArgumentOfZeroThrows);
    test("test_a_log_file_that_no_longer_exists_throws", assertLogFileThatNoLongerExistsThrows);
    test("test_a_path_with_a_double_quote_throws", assertPathWithDoubleQuoteThrows);
    test("test_zero_fix_files_still_writes_a_copy", assertZeroFixFilesStillWritesCopy);
    registerMaxHelpersTests();
}

if (import.meta.main) {
    main();
}
