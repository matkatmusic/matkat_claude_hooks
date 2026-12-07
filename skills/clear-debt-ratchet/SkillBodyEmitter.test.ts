// The emitter turns the debt log into the skill body, and writes the workflow copy when no file needs a split.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, resolve } from "node:path";
import { buildSkillBody } from "./SkillBodyEmitter.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

const MAX_FILE_LINES = 100;
const REPORT_PATH = resolve(import.meta.dirname, "../../debt-ratchet/debtRatchetReport.ts");
const ORDER_PATH = resolve(import.meta.dirname, "orderDebtFixes.ts");
const WRITE_PATH = resolve(import.meta.dirname, "writeFixWorkflow.ts");

// A new git repo outside dotfiles.
function createFolder(): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/clear debt body-`));
    spawnSync("git", ["init", "-q"], { cwd: folder });
    return folder;
}

// Creates each source file. Each has one debt item; a path in longPaths is over the line limit.
function writeDebtLog(repo: string, logPath: string, shortPaths: string[], longPaths: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of [...shortPaths, ...longPaths]) {
        writeFileSync(`${repo}/${path}`, "x\n");
        const lineCount = longPaths.includes(path) ? MAX_FILE_LINES + 1 : 10;
        files[path] = 1;
        details[path] = { eslintLines: [1], eslintMessages: [], longCommentLines: [], lineCount, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: Object.keys(files).length, details }));
}

function getCopyPath(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`;
}

function getPromptsFolder(repo: string): string {
    return `${repo}/.claude_hooks/clear-debt-ratchet/prompts`;
}

function buildBodyFromLog(commandText: string, shortPaths: string[], longPaths: string[]): { body: string; repo: string; logPath: string } {
    const repo = createFolder();
    const logPath = `${repo}/log.json`;
    writeDebtLog(repo, logPath, shortPaths, longPaths);
    const body = buildSkillBody(commandText, repo, logPath, MAX_FILE_LINES);
    return { body, repo, logPath };
}

test("test_a missing log gives only the order to run /debt-ratchet", () => {
    // build the body for a log that does not exist
    const repo = createFolder();
    const body = buildSkillBody("", repo, `${repo}/none.json`, MAX_FILE_LINES);
    // the body names /debt-ratchet and no script, and no copy is written
    assert.ok(body.includes("/debt-ratchet"));
    assert.equal(body.includes(".ts"), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.equal(existsSync(getCopyPath(repo)), false);
});

test("test_a log that is not JSON throws", () => {
    const repo = createFolder();
    writeFileSync(`${repo}/log.json`, "{");
    assert.throws(() => buildSkillBody("", repo, `${repo}/log.json`, MAX_FILE_LINES), SyntaxError);
});

test("test_every_run_adds_the_gitignore_line_one_time", () => {
    // a run with no log and a run with no file to fix, in the same repo
    const repo = createFolder();
    buildSkillBody("", repo, `${repo}/none.json`, MAX_FILE_LINES);
    writeDebtLog(repo, `${repo}/log.json`, [], []);
    buildSkillBody("", repo, `${repo}/log.json`, MAX_FILE_LINES);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/clear-debt-ratchet/\n");
});

test("test_no split file writes the copy and gives its path", () => {
    const { body, repo, logPath } = buildBodyFromLog("", ["a.ts"], []);
    // the copy exists and holds the absolute file path
    assert.ok(readFileSync(getCopyPath(repo), "utf8").includes(JSON.stringify(`${repo}/a.ts`)));
    // the body holds the ready Workflow input, the log path, the project folder and the real script paths
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
    assert.ok(body.includes(logPath));
    assert.ok(body.includes(`\`${repo}\``));
    assert.ok(body.includes(`bun "${ORDER_PATH}" --renames`));
    assert.ok(body.includes(`bun "${REPORT_PATH}"`));
    // there is no command left that writes the copy
    assert.equal(body.includes(WRITE_PATH), false);
});

test("test_the_body_removes_the_prompts_folder_before_the_full_test_run", () => {
    const { body, repo } = buildBodyFromLog("", ["a.ts"], []);
    const command = `rm -rf '${getPromptsFolder(repo)}'`;
    assert.ok(body.includes(command));
    assert.ok(body.indexOf(command) < body.indexOf("full test suite"));
    assert.ok(body.indexOf(command) > body.indexOf("filesWithoutReport"));
    // the command removes the folder, and does not fail when the folder is already gone
    assert.equal(existsSync(getPromptsFolder(repo)), true);
    assert.equal(spawnSync("sh", ["-c", command]).status, 0);
    assert.equal(existsSync(getPromptsFolder(repo)), false);
    assert.equal(spawnSync("sh", ["-c", command]).status, 0);
    assert.equal(existsSync(getCopyPath(repo)), true);
});

test("test_two split files are listed with absolute paths and no copy is written", () => {
    const { body, repo } = buildBodyFromLog("7", [], ["long one.ts", "b.ts"]);
    assert.ok(body.includes(`\`${repo}/long one.ts\``));
    assert.ok(body.includes(`\`${repo}/b.ts\``));
    assert.ok(body.includes(String(MAX_FILE_LINES)));
    // the commands to run after the splits are complete
    assert.ok(body.includes(`bun "${REPORT_PATH}"`));
    // assert.ok(body.includes(`bun "${WRITE_PATH}" 7`));
    assert.ok(body.includes(`bun "${WRITE_PATH}" 7 1`));
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
    assert.ok(body.includes(`rm -rf '${getPromptsFolder(repo)}'`));
    assert.equal(existsSync(getCopyPath(repo)), false);
});

test("test_no file to fix writes no copy and keeps the rename step", () => {
    const { body, repo } = buildBodyFromLog("", [], []);
    assert.equal(existsSync(getCopyPath(repo)), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.ok(body.includes(`bun "${ORDER_PATH}" --renames`));
});

// The second word is now the number of files per agent, so "3 extra words" throws.
// const HELPER_COUNTS: [string, number][] = [["7", 7], ["", 4], ["\n", 4], ["3 extra words\n", 3]];
const HELPER_COUNTS: [string, number][] = [["7", 7], ["", 4], ["\n", 4], ["3 5 extra words\n", 3]];

const FILE_COUNTS: [string, number][] = [["", 1], ["5", 1], ["2 3", 3], ["2 3 extra\n", 3]];

for (const [commandText, filesPerAgent] of FILE_COUNTS) {
    test(`test_command text ${JSON.stringify(commandText)} gives ${filesPerAgent} files per agent`, () => {
        const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
        assert.ok(readFileSync(getCopyPath(repo), "utf8").includes(`const filesPerAgent = ${filesPerAgent}\n`));
    });
}

for (const commandText of ["2 0", "2 -1", "2 2.5", "2 abc"]) {
    test(`test_command text ${JSON.stringify(commandText)} throws for the files per agent`, () => {
        assert.throws(() => buildBodyFromLog(commandText, ["a.ts"], []), /files per agent/);
    });
}

test("test_the_split_step_command_carries_the_files_per_agent", () => {
    const { body } = buildBodyFromLog("7 3", [], ["b.ts"]);
    assert.ok(body.includes(`bun "${WRITE_PATH}" 7 3`));
});

for (const [commandText, maxHelpers] of HELPER_COUNTS) {
    test(`test_command text ${JSON.stringify(commandText)} gives ${maxHelpers} helpers`, () => {
        const { repo } = buildBodyFromLog(commandText, ["a.ts"], []);
        assert.ok(readFileSync(getCopyPath(repo), "utf8").includes(`const maxHelpers = ${maxHelpers}\n`));
    });
}

for (const commandText of ["0", "-1", "2.5", "abc"]) {
    test(`test_command text ${JSON.stringify(commandText)} throws`, () => {
        assert.throws(() => buildBodyFromLog(commandText, ["a.ts"], []), /number of helpers/);
    });
}

test("test_a second run writes over the old copy", () => {
    const { repo, logPath } = buildBodyFromLog("", ["old.ts"], []);
    writeDebtLog(repo, logPath, ["new.ts"], []);
    buildSkillBody("", repo, logPath, MAX_FILE_LINES);
    const copy = readFileSync(getCopyPath(repo), "utf8");
    assert.ok(copy.includes("new.ts"));
    assert.equal(copy.includes("old.ts"), false);
});

test("test_the script reads the command text from stdin and prints only the body", () => {
    // a git repo with a debt log, and a session working folder below the git root
    const repo = createFolder();
    const subfolder = `${repo}/sub`;
    mkdirSync(subfolder);
    const { logPath, maxFileLines } = readDebtPaths(subfolder);
    writeDebtLog(repo, logPath, ["a.ts"], []);
    const run = spawnSync("bun", [`${import.meta.dirname}/SkillBodyEmitter.ts`], { cwd: subfolder, input: "6\n", encoding: "utf8" });
    const expected = buildSkillBody("6", subfolder, logPath, maxFileLines);
    rmSync(logPath);
    assert.equal(run.stderr, "");
    assert.equal(run.stdout, expected);
    // the log is named for the git root, and the copy is under the git root, not under the subfolder
    assert.equal(basename(logPath), `repo-${basename(repo)}.json`);
    assert.ok(readFileSync(getCopyPath(repo), "utf8").includes("const maxHelpers = 6\n"));
    assert.equal(existsSync(`${subfolder}/.claude_hooks`), false);
});

// Old tests, from when the working folder was not a git repo and the log held made-up paths.
/*
function createFolder(): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/clear-debt-body-`));
}

// Each path has one debt item; a path in longPaths is over the line limit.
function writeDebtLog(logPath: string, shortPaths: string[], longPaths: string[]): void {
    const files: Record<string, number> = {};
    const details: Record<string, object> = {};
    for (const path of [...shortPaths, ...longPaths]) {
        const lineCount = longPaths.includes(path) ? MAX_FILE_LINES + 1 : 10;
        files[path] = 1;
        details[path] = { eslintLines: [1], longCommentLines: [], lineCount, missingTest: false };
    }
    writeFileSync(logPath, JSON.stringify({ files, total: Object.keys(files).length, details }));
}

function getCopyPath(workingFolder: string): string {
    return `${workingFolder}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`;
}

function buildBodyFromLog(commandText: string, shortPaths: string[], longPaths: string[]): { body: string; workingFolder: string; logPath: string } {
    const workingFolder = createFolder();
    const logPath = `${workingFolder}/log.json`;
    writeDebtLog(logPath, shortPaths, longPaths);
    const body = buildSkillBody(commandText, workingFolder, logPath, MAX_FILE_LINES);
    return { body, workingFolder, logPath };
}

test("test_a missing log gives only the order to run /debt-ratchet", () => {
    // build the body for a log that does not exist
    const workingFolder = createFolder();
    const body = buildSkillBody("", workingFolder, `${workingFolder}/none.json`, MAX_FILE_LINES);
    // the body names /debt-ratchet and no script, and no copy is written
    assert.ok(body.includes("/debt-ratchet"));
    assert.equal(body.includes(".ts"), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.equal(existsSync(getCopyPath(workingFolder)), false);
});

test("test_a log that is not JSON throws", () => {
    const workingFolder = createFolder();
    writeFileSync(`${workingFolder}/log.json`, "{");
    assert.throws(() => buildSkillBody("", workingFolder, `${workingFolder}/log.json`, MAX_FILE_LINES), SyntaxError);
});

test("test_no split file writes the copy and gives its path", () => {
    const { body, workingFolder, logPath } = buildBodyFromLog("", ["/r/a.ts"], []);
    // the copy exists and holds the file list
    assert.ok(readFileSync(getCopyPath(workingFolder), "utf8").includes(`["/r/a.ts"]`));
    // the body holds the ready Workflow input, the log path, and the real script paths
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(workingFolder) })));
    assert.ok(body.includes(logPath));
    assert.ok(body.includes(`bun "${ORDER_PATH}" --renames`));
    assert.ok(body.includes(`bun "${REPORT_PATH}"`));
    // there is no command left that writes the copy
    assert.equal(body.includes(WRITE_PATH), false);
});

test("test_two split files are listed and no copy is written", () => {
    const { body, workingFolder } = buildBodyFromLog("7", [], ["/r/long one.ts", "/r/b.ts"]);
    assert.ok(body.includes("/r/long one.ts"));
    assert.ok(body.includes("/r/b.ts"));
    assert.ok(body.includes(String(MAX_FILE_LINES)));
    // the commands to run after the splits are complete
    assert.ok(body.includes(`bun "${REPORT_PATH}"`));
    assert.ok(body.includes(`bun "${WRITE_PATH}" 7`));
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(workingFolder) })));
    assert.equal(existsSync(getCopyPath(workingFolder)), false);
});

test("test_no file to fix writes no copy and keeps the rename step", () => {
    const { body, workingFolder } = buildBodyFromLog("", [], []);
    assert.equal(existsSync(getCopyPath(workingFolder)), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.ok(body.includes(`bun "${ORDER_PATH}" --renames`));
});

for (const [commandText, maxHelpers] of HELPER_COUNTS) {
    test(`test_command text ${JSON.stringify(commandText)} gives ${maxHelpers} helpers`, () => {
        const { workingFolder } = buildBodyFromLog(commandText, ["/r/a.ts"], []);
        assert.ok(readFileSync(getCopyPath(workingFolder), "utf8").includes(`const maxHelpers = ${maxHelpers}\n`));
    });
}

for (const commandText of ["0", "-1", "2.5", "abc"]) {
    test(`test_command text ${JSON.stringify(commandText)} throws`, () => {
        assert.throws(() => buildBodyFromLog(commandText, ["/r/a.ts"], []), /number of helpers/);
    });
}

test("test_a second run writes over the old copy", () => {
    const { workingFolder, logPath } = buildBodyFromLog("", ["/r/old.ts"], []);
    writeDebtLog(logPath, ["/r/new.ts"], []);
    buildSkillBody("", workingFolder, logPath, MAX_FILE_LINES);
    const copy = readFileSync(getCopyPath(workingFolder), "utf8");
    assert.ok(copy.includes("/r/new.ts"));
    assert.equal(copy.includes("/r/old.ts"), false);
});

test("test_the script reads the command text from stdin and prints only the body", () => {
    // a git repo with a debt log, and a session working folder below the git root
    const repo = createFolder();
    spawnSync("git", ["init", "-q"], { cwd: repo });
    const subfolder = `${repo}/sub`;
    mkdirSync(subfolder);
    const { logPath, maxFileLines } = readDebtPaths(subfolder);
    writeDebtLog(logPath, ["/r/a.ts"], []);
    const run = spawnSync("bun", [`${import.meta.dirname}/SkillBodyEmitter.ts`], { cwd: subfolder, input: "6\n", encoding: "utf8" });
    const expected = buildSkillBody("6", subfolder, logPath, maxFileLines);
    rmSync(logPath);
    assert.equal(run.stderr, "");
    assert.equal(run.stdout, expected);
    // the log is named for the git root, and the copy is under the working folder
    assert.equal(basename(logPath), `repo-${basename(repo)}.json`);
    assert.ok(readFileSync(getCopyPath(subfolder), "utf8").includes("const maxHelpers = 6\n"));
});
*/
