import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRepo, executeScript, getLogPath, listPromptFiles, readFixJobs, runScript } from "./writeFixWorkflowTestHelper.ts";

function getIgnoreLine(): string {
    return ".claude_hooks/clear-debt-ratchet/";
}

function assertCopyAndPromptsAreInProjectTopFolder(): void {
    // Run from a subfolder.
    const { run, repo } = executeScript(["3"], ["a.ts", "b.ts"]);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    assert.deepEqual(Object.keys(printed), ["scriptPath", "fixFileCount"]);
    assert.equal(printed.fixFileCount, 2);
    assert.equal(printed.scriptPath, `${repo}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`);
    assert.equal(listPromptFiles(repo).length, 2);
    assert.equal(existsSync(`${repo}/sub/.claude_hooks`), false);
}
test("test_the_copy_and_the_prompts_are_in_the_project_top_folder", assertCopyAndPromptsAreInProjectTopFolder);

function assertEveryPathOfRelativeLogPathIsAbsolute(): void {
    const { run, repo } = executeScript(["1"], ["a.ts"]);
    const fixJobs = readFixJobs(JSON.parse(run.stdout).scriptPath);
    const [sourcePath, promptPath] = fixJobs[0];
    assert.equal(sourcePath, `${repo}/a.ts`);
    assert.ok(promptPath.startsWith(`${repo}/.claude_hooks/clear-debt-ratchet/prompts/`), promptPath);
    const prompt = readFileSync(promptPath, "utf8");
    assert.ok(prompt.includes(`${repo}/a.ts`));
    assert.equal(prompt.includes("- a.ts"), false);
}
test("test_every_path_of_a_relative_log_path_is_absolute", assertEveryPathOfRelativeLogPathIsAbsolute);

function assertPromptOfTsFileWithNoTestHoldsTracedFunctionLists(): void {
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
}
test("test_the_prompt_of_a_ts_file_with_no_test_holds_the_traced_function_lists", assertPromptOfTsFileWithNoTestHoldsTracedFunctionLists);

function assertTwoFilesWithSameNameGetTwoPromptFiles(): void {
    const repo = createRepo();
    const { run } = executeScript(["1"], ["a.ts", "sub/a.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 2);
}
test("test_two_files_with_the_same_name_get_two_prompt_files", assertTwoFilesWithSameNameGetTwoPromptFiles);

function assertAfterSecondRunOnlyItsPromptFilesExist(): void {
    const repo = createRepo();
    executeScript(["1"], ["old.ts", "also.ts"], repo);
    const { run } = executeScript(["1"], ["new.ts"], repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(listPromptFiles(repo).length, 1);
    const sourcePaths: string[] = [];
    for (const job of readFixJobs(JSON.parse(run.stdout).scriptPath))
        sourcePaths.push(job[0]);
    assert.deepEqual(sourcePaths, [`${repo}/new.ts`]);
}
test("test_after_a_second_run_only_its_prompt_files_exist", assertAfterSecondRunOnlyItsPromptFilesExist);

function assertEveryRunKeepsOneGitignoreLineAndGitShowsOnlyTheGitignore(): void {
    const repo = createRepo();
    writeFileSync(`${repo}/.gitignore`, "node_modules/");
    executeScript(["1"], ["a.ts"], repo);
    executeScript(["1"], ["a.ts"], repo);
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), `node_modules/\n${getIgnoreLine()}\n`);
    const status = spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: repo, encoding: "utf8" });
    assert.equal(status.stdout, "?? .gitignore\n?? a.ts\n");
}
test("test_every_run_keeps_one_gitignore_line_and_git_shows_only_the_gitignore", assertEveryRunKeepsOneGitignoreLineAndGitShowsOnlyTheGitignore);
