import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";

interface ScriptRun {
    run: SpawnSyncReturns<string>;
    repo: string;
    subfolder: string;
}

// Writes a debt log in which each path in fixFiles has debt and is short.
function writeDebtLog(logPath: string, fixFiles: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of fixFiles) {
        files[path] = 1;
        details[path] = { eslintLines: [1], longCommentLines: [], lineCount: 10, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: fixFiles.length, details }));
}

// Runs the script in a subfolder of a new git repo that has its own debt log. Removes the log after.
function executeScript(scriptArguments: string[], fixFiles: string[]): ScriptRun {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/write-fix-workflow-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    const subfolder = `${repo}/sub`;
    mkdirSync(subfolder);
    const ledgerFolder = getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    const logPath = `${ledgerFolder}/repo-${basename(repo)}.json`;
    mkdirSync(ledgerFolder, { recursive: true });
    writeDebtLog(logPath, fixFiles);
    const run = spawnSync("bun", [`${import.meta.dirname}/writeFixWorkflow.ts`, ...scriptArguments], { cwd: subfolder, encoding: "utf8" });
    rmSync(logPath);
    return { run, repo, subfolder };
}

function validateCopyIsInTheWorkingFolderAndHiddenFromGit(): void {
    const { run, repo, subfolder } = executeScript(["3"], ["/repo/a.ts", "/repo/b.ts"]);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    // Only the path of the copy and the number of files are printed.
    assert.deepEqual(Object.keys(printed), ["scriptPath", "fixFileCount"]);
    assert.equal(printed.fixFileCount, 2);
    // The copy is inside the session working folder, not only inside the git root.
    assert.ok(printed.scriptPath.startsWith(`${subfolder}/`), printed.scriptPath);
    // The copy holds the file list.
    assert.ok(readFileSync(printed.scriptPath, "utf8").includes(`["/repo/a.ts","/repo/b.ts"]`));
    // git shows no new file.
    const status = spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: repo, encoding: "utf8" });
    assert.equal(status.stdout, "");
}

function validateOldCopyIsOverwritten(): void {
    const first = executeScript(["1"], ["/repo/old.ts"]);
    const scriptPath = JSON.parse(first.run.stdout).scriptPath;
    // A second run in the same folder, with the same log name.
    const ledgerFolder = getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    const logPath = `${ledgerFolder}/repo-${basename(first.repo)}.json`;
    writeDebtLog(logPath, ["/repo/new.ts"]);
    const second = spawnSync("bun", [`${import.meta.dirname}/writeFixWorkflow.ts`, "1"], { cwd: first.subfolder, encoding: "utf8" });
    rmSync(logPath);
    assert.equal(second.status, 0, second.stderr);
    const copy = readFileSync(scriptPath, "utf8");
    assert.ok(copy.includes("/repo/new.ts"));
    assert.equal(copy.includes("/repo/old.ts"), false);
}

function validateZeroFixFilesStillWritesACopy(): void {
    const { run } = executeScript(["2"], []);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    assert.equal(printed.fixFileCount, 0);
    assert.ok(existsSync(printed.scriptPath));
}

function validateBadMaxHelpersFails(scriptArguments: string[]): void {
    const { run } = executeScript(scriptArguments, ["/repo/a.ts"]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
}

test("test_the_copy_is_in_the_working_folder_and_hidden_from_git", validateCopyIsInTheWorkingFolderAndHiddenFromGit);
test("test_an_old_copy_is_overwritten", validateOldCopyIsOverwritten);
test("test_zero_fix_files_still_writes_a_copy", validateZeroFixFilesStillWritesACopy);
test("test_a_missing_maxHelpers_fails", validateBadMaxHelpersFails.bind(null, []));
test("test_a_maxHelpers_that_is_a_word_fails", validateBadMaxHelpersFails.bind(null, ["abc"]));
test("test_a_maxHelpers_of_zero_fails", validateBadMaxHelpersFails.bind(null, ["0"]));
test("test_a_negative_maxHelpers_fails", validateBadMaxHelpersFails.bind(null, ["-1"]));
test("test_a_maxHelpers_that_is_a_fraction_fails", validateBadMaxHelpersFails.bind(null, ["1.5"]));
