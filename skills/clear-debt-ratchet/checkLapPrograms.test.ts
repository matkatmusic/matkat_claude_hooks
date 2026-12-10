#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";

function executeLapProgram(repo: string, program: string): { status: number | null; stdout: string; stderr: string } {
    return spawnSync("bun", [`${import.meta.dirname}/${program}`], { cwd: repo, encoding: "utf8" });
}

function assertCheckWithoutABaselineThrows(): void {
    // a repo where no baseline was recorded
    const repo = createRepo({ "a.ts": getSourceText() });
    const run = executeLapProgram(repo, "checkLap.ts");
    // the check fails and names the missing file
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("typeBaseline.json"), run.stderr);
}

function assertProjectWithNoTsconfigRecordsAnEmptyBaseline(): void {
    // a repo with no tsconfig.json
    const repo = createRepo({ "a.ts": getSourceText() });
    const record = executeLapProgram(repo, "recordTypeBaseline.ts");
    assert.equal(record.status, 0, record.stderr);
    // no error was found before the run
    assert.deepEqual(JSON.parse(record.stdout), { typeErrorsBeforeRunCount: 0 });
    // the check runs with that baseline and ignores nothing
    const check = executeLapProgram(repo, "checkLap.ts");
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout).ignoredTypeErrorCount, 0);
}

function main(): void {
    test("test_check_without_a_baseline_throws", { timeout: 60000 }, assertCheckWithoutABaselineThrows);
    test("test_project_with_no_tsconfig_records_an_empty_baseline", { timeout: 60000 }, assertProjectWithNoTsconfigRecordsAnEmptyBaseline);
}

if (import.meta.main) {
    main();
}
