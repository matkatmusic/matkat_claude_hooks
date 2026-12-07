import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
// import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename } from "node:path";
import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { addGitignoreLine } from "./writeFixWorkflow.ts";

interface ScriptRun {
    run: SpawnSyncReturns<string>;
    repo: string;
    subfolder: string;
}

const IGNORE_LINE = ".claude_hooks/clear-debt-ratchet/";

function getLogPath(repo: string): string {
    const ledgerFolder = getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    mkdirSync(ledgerFolder, { recursive: true });
    return `${ledgerFolder}/repo-${basename(repo)}.json`;
}

// Writes a debt log in which each path in fixFiles has debt and is short.
function writeDebtLog(logPath: string, fixFiles: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of fixFiles) {
        files[path] = 1;
        // details[path] = { eslintLines: [1], longCommentLines: [], lineCount: 10, missingTest: false };
        details[path] = { eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message: "Unexpected any." }], longCommentLines: [], lineCount: 10, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: fixFiles.length, details }));
}

// A new git repo outside dotfiles, with a subfolder.
function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/write fix workflow-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    mkdirSync(`${repo}/sub`);
    return repo;
}

function runScript(repo: string, scriptArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/writeFixWorkflow.ts`, ...scriptArguments], { cwd: `${repo}/sub`, encoding: "utf8" });
}

// Creates each source file, then runs the script in the subfolder with a debt log of those files. Removes the log after.
function executeScript(scriptArguments: string[], fixFiles: string[], repo: string = createRepo()): ScriptRun {
    for (const path of fixFiles)
        writeFileSync(path.startsWith("/") ? path : `${repo}/${path}`, "x\n");
    const logPath = getLogPath(repo);
    writeDebtLog(logPath, fixFiles);
    const run = runScript(repo, scriptArguments);
    rmSync(logPath);
    return { run, repo, subfolder: `${repo}/sub` };
}

function readFixJobs(scriptPath: string): [string, string][] {
    const line = readFileSync(scriptPath, "utf8").match(/^const fixJobs = (.*)$/m);
    assert.ok(line, "no fixJobs line");
    return JSON.parse(line[1]);
}

function listPromptFiles(repo: string): string[] {
    return readdirSync(`${repo}/.claude_hooks/clear-debt-ratchet/prompts`).sort();
}

test("test_the_copy_and_the_prompts_are_in_the_project_top_folder", () => {
    // Run from a subfolder.
    const { run, repo } = executeScript(["3"], ["a.ts", "b.ts"]);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    assert.deepEqual(Object.keys(printed), ["scriptPath", "fixFileCount"]);
    assert.equal(printed.fixFileCount, 2);
    assert.equal(printed.scriptPath, `${repo}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`);
    assert.equal(listPromptFiles(repo).length, 2);
    assert.equal(existsSync(`${repo}/sub/.claude_hooks`), false);
});

test("test_every_path_of_a_relative_log_path_is_absolute", () => {
    const { run, repo } = executeScript(["1"], ["a.ts"]);
    const fixJobs = readFixJobs(JSON.parse(run.stdout).scriptPath);
    const [sourcePath, promptPath] = fixJobs[0];
    assert.equal(sourcePath, `${repo}/a.ts`);
    assert.ok(promptPath.startsWith(`${repo}/.claude_hooks/clear-debt-ratchet/prompts/`), promptPath);
    const prompt = readFileSync(promptPath, "utf8");
    assert.ok(prompt.includes(`${repo}/a.ts`));
    assert.equal(prompt.includes("- a.ts"), false);
});

test("test_the_prompt_of_a_ts_file_with_no_test_holds_the_traced_function_lists", () => {
    // A file with one export that fetches and one that does not, and no test file.
    const repo = createRepo();
    writeFileSync(`${repo}/a.ts`, `export function addOne(n: number) { return n + 1; }\nexport function loadPage() { return fetch("x"); }\n`);
    const logPath = getLogPath(repo);
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 2, missingTest: true };
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } }));
    const run = runScript(repo, ["1"]);
    rmSync(logPath);
    assert.equal(run.status, 0, run.stderr);
    const prompt = readFileSync(readFixJobs(JSON.parse(run.stdout).scriptPath)[0][1], "utf8");
    assert.ok(prompt.includes("\n- addOne\n"));
    assert.ok(prompt.includes("\n// - loadPage\n"));
    assert.equal(prompt.includes("\n- loadPage\n"), false);
});

test("test_two_files_with_the_same_name_get_two_prompt_files", () => {
    const repo = createRepo();
    const { run } = executeScript(["1"], ["a.ts", "sub/a.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 2);
});

test("test_after_a_second_run_only_its_prompt_files_exist", () => {
    const repo = createRepo();
    executeScript(["1"], ["old.ts", "also.ts"], repo);
    const { run } = executeScript(["1"], ["new.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 1);
    assert.deepEqual(readFixJobs(JSON.parse(run.stdout).scriptPath).map((job) => job[0]), [`${repo}/new.ts`]);
});

test("test_every_run_keeps_one_gitignore_line_and_git_shows_only_the_gitignore", () => {
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, "node_modules/");
    executeScript(["1"], ["a.ts"], repo);
    executeScript(["1"], ["a.ts"], repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), `node_modules/\n${IGNORE_LINE}\n`);
    const status = spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: repo, encoding: "utf8" });
    assert.equal(status.stdout, "?? .gitignore\n?? a.ts\n");
});

test("test_a_folder_that_a_parent_rule_ignores_adds_no_gitignore_line", () => {
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, ".claude_hooks/\n");
    addGitignoreLine(repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/\n");
});

test("test_a_tracked_file_in_the_ignored_folder_adds_no_second_gitignore_line", () => {
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, `${IGNORE_LINE}\n`);
    mkdirSync(`${repo}/${IGNORE_LINE}`, { recursive: true });
    writeFileSync(`${repo}/${IGNORE_LINE}kept.txt`, "x\n");
    spawnSync("git", ["add", "-f", `${IGNORE_LINE}kept.txt`], { cwd: repo });
    addGitignoreLine(repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), `${IGNORE_LINE}\n`);
});

test("test_a_folder_outside_git_throws_and_gets_no_gitignore", () => {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/write fix no repo-`));
    assert.throws(() => addGitignoreLine(folder), /check-ignore/);
    assert.equal(existsSync(`${folder}/.gitignore`), false);
});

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

for (const scriptArguments of [[], ["abc"], ["0"], ["-1"], ["1.5"]]) {
    test(`test_maxHelpers_${JSON.stringify(scriptArguments)}_fails`, () => {
        const { run } = executeScript(scriptArguments, ["a.ts"]);
        assert.notEqual(run.status, 0);
        assert.equal(run.stdout, "");
    });
}

// Old tests, from when the copy went under the chat's folder and held only the file list.
/*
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
*/
