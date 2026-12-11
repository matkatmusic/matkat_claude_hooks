// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { sortDebtFixes } from "./orderDebtFixes.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

function getMaxFileLines(): number {
    return 100;
}

function buildLog(lineCount: number, debtCount: number): DebtLog {
    return {
        files: { "a.ts": debtCount },
        total: debtCount,
        details: { "a.ts": { eslintLines: [], longCommentLines: [], lineCount, missingTest: false } },
    };
}

function assertFileOverLineLimitIsInSplitFilesOnly() {
    // The file has 101 lines and the limit is 100.
    const log = buildLog(getMaxFileLines() + 1, 3);
    // The file has debt, so it could also go in fixFiles.
    const result = sortDebtFixes(log, getMaxFileLines());
    // The file must be in splitFiles and must not be in fixFiles.
    assert.deepEqual(result.splitFiles, ["a.ts"]);
    assert.deepEqual(result.fixFiles, []);
}

function assertShortFileWithDebtIsInFixFiles() {
    // The file has 100 lines (at the limit, not over) and 3 debt items.
    const log = buildLog(getMaxFileLines(), 3);
    const result = sortDebtFixes(log, getMaxFileLines());
    // The file must be in fixFiles and must not be in splitFiles.
    assert.deepEqual(result.splitFiles, []);
    assert.deepEqual(result.fixFiles, ["a.ts"]);
}

function assertShortFileWithZeroDebtIsSkipped() {
    // The file has 10 lines and 0 debt items.
    const log = buildLog(10, 0);
    const result = sortDebtFixes(log, getMaxFileLines());
    // The file must be in neither list.
    assert.deepEqual(result.splitFiles, []);
    assert.deepEqual(result.fixFiles, []);
}

function assertFileOverLineLimitWithZeroDebtIsInSplitFiles() {
    // The file has 101 lines (over the limit of 100) and 0 debt items.
    const log = buildLog(getMaxFileLines() + 1, 0);
    const result = sortDebtFixes(log, getMaxFileLines());
    // The file must be in splitFiles and must not be in fixFiles.
    assert.deepEqual(result.splitFiles, ["a.ts"]);
    assert.deepEqual(result.fixFiles, []);
}

// Writes a debt log with the two fix files /repo/a.ts and /repo/b.ts.
function writeLogWithTwoFixFiles(logPath: string): void {
    const files: DebtLog["files"] = {};
    const details: DebtLog["details"] = {};
    for (const path of ["/repo/a.ts", "/repo/b.ts"]) {
        files[path] = 1;
        details[path] = { eslintLines: [1], longCommentLines: [], lineCount: 10, missingTest: false };
    }
    const exportedFunctionsToRename = [{ path: "/repo/a.ts", functionName: "thing" }];
    writeFileSync(logPath, JSON.stringify({ files, total: 2, details, exportedFunctionsToRename }));
}

// Runs the command in a new git repo with its own debt log. Removes the log after.
function executeCommand(commandArguments: string[]): SpawnSyncReturns<string> {
    const repo = mkdtempSync(`${tmpdir()}/order-debt-fixes-`);
    spawnSync("git", ["init", "-q"], { cwd: repo });
    const ledgerFolder = getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    const logPath = `${ledgerFolder}/repo-${basename(repo)}.json`;
    mkdirSync(ledgerFolder, { recursive: true });
    writeLogWithTwoFixFiles(logPath);
    const run = spawnSync("bun", [`${import.meta.dirname}/orderDebtFixes.ts`, ...commandArguments], { cwd: repo, encoding: "utf8" });
    rmSync(logPath);
    return run;
}

// function validateFileCountIsPrintedWithoutTheList() {
//     const run = executeCommand([]);
//     assert.equal(run.status, 0, run.stderr);
//     const printed = JSON.parse(run.stdout);
//     assert.equal(printed.fixFileCount, 2);
//     // The list of fix files is too large for the caller.
//     assert.equal("fixFiles" in printed, false);
//     assert.deepEqual(printed.splitFiles, []);
// }

// function validateRenamesArePrintedFromTheLog() {
//     const run = executeCommand(["--renames"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(JSON.parse(run.stdout), [{ path: "/repo/a.ts", functionName: "thing" }]);
// }

// function validateRenamesFailsForALogWithoutTheList() {
//     // An old log has no rename list. An empty answer would read as "nothing to rename".
//     const repo = mkdtempSync(`${tmpdir()}/order-debt-fixes-`);
//     spawnSync("git", ["init", "-q"], { cwd: repo });
//     const ledgerFolder = getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
//     const logPath = `${ledgerFolder}/repo-${basename(repo)}.json`;
//     writeFileSync(logPath, JSON.stringify({ files: {}, total: 0, details: {} }));
//     const run = spawnSync("bun", [`${import.meta.dirname}/orderDebtFixes.ts`, "--renames"], { cwd: repo, encoding: "utf8" });
//     rmSync(logPath);
//     assert.notEqual(run.status, 0);
//     assert.equal(run.stdout, "");
// }

// test("test_renames_fails_for_a_log_without_the_list", validateRenamesFailsForALogWithoutTheList);
// test("test_the_command_prints_the_number_of_fix_files_without_the_list", validateFileCountIsPrintedWithoutTheList);
// test("test_renames_prints_the_rename_list_of_the_log", validateRenamesArePrintedFromTheLog);

test("test_orderDebtFixes_puts_file_over_line_limit_in_splitFiles_only", assertFileOverLineLimitIsInSplitFilesOnly);
test("test_orderDebtFixes_puts_file_over_line_limit_with_zero_debt_in_splitFiles", assertFileOverLineLimitWithZeroDebtIsInSplitFiles);
test("test_orderDebtFixes_puts_short_file_with_debt_in_fixFiles", assertShortFileWithDebtIsInFixFiles);
test("test_orderDebtFixes_skips_short_file_with_zero_debt", assertShortFileWithZeroDebtIsSkipped);
