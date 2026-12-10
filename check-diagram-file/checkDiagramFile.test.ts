#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { validateDiagramFile } from "./checkDiagramFile.ts";

function createFakeChecker(script: string): string {
    const checkerPath = join(mkdtempSync(join(tmpdir(), "fake checker ")), "fakeChecker.ts");
    writeFileSync(checkerPath, script);
    return checkerPath;
}

function buildInput(checkerPath: string, filePath: string) {
    return { settings: { CLAUDE_HOOKS_CHECK_DIAGRAM_FILE_CHECKER_PATH: checkerPath }, tool_input: { file_path: filePath } };
}

function executeWithMissingChecker(filePath: string) {
    return validateDiagramFile(buildInput("/no/such/checkDiagram.ts", filePath));
}

function assertFileThatIsNotMmdRunsNoCheck(): void {
    // The checker path is missing, so a check that runs would throw.
    // Each path misses the exact ".mmd" ending.
    for (const filePath of ["/x/a.ts", "/x/a.MMD", "/x/a.mmd.bak"])
        assert.equal(executeWithMissingChecker(filePath), undefined);
}

function assertMmdFileThatPassesGivesNoOutput(): void {
    // The fake checker passes the file.
    const checkerPath = createFakeChecker('console.log("OK " + process.argv[2]);');
    // The hook gives no result.
    assert.equal(validateDiagramFile(buildInput(checkerPath, "/x/a.mmd")), undefined);
}

function assertMmdFileWithProblemsGivesTheProblemsToTheAgent(): void {
    // The fake checker prints one problem that names the path it received.
    const checkerPath = createFakeChecker('console.log("problem in " + process.argv[2]); process.exit(1);');
    // The path holds spaces.
    const result = validateDiagramFile(buildInput(checkerPath, "/x/my plans/a b.mmd"));
    // The result blocks and holds the problem line with the whole path.
    assert.equal(result?.decision, "block");
    assert.ok(result?.reason.includes("problem in /x/my plans/a b.mmd"));
}

function assertMissingCheckerThrows(): void {
    // Bun exits 1 with no stdout for a missing script: that is a failure, not a problem list.
    assert.throws(executeWithMissingChecker.bind(null, "/x/a.mmd"));
}

function main(): void {
    test("test_file_that_is_not_mmd_runs_no_check", assertFileThatIsNotMmdRunsNoCheck);
    test("test_mmd_file_that_passes_gives_no_output", assertMmdFileThatPassesGivesNoOutput);
    test("test_mmd_file_with_problems_gives_the_problems_to_the_agent", assertMmdFileWithProblemsGivesTheProblemsToTheAgent);
    test("test_missing_checker_throws", assertMissingCheckerThrows);
}

if (import.meta.main) {
    main();
}
