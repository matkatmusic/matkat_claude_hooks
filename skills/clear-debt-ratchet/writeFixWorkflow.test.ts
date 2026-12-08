import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRepo, executeScript, listPromptFiles, readFixJobs } from "./writeFixWorkflowTestHelper.ts";

function getIgnoreLine(): string {
    return ".claude_hooks/clear-debt-ratchet/";
}

function assertCopyAndPromptsAreInProjectTopFolder(): void {
    // Run from a subfolder.
    const { run, repo } = executeScript(["3"], ["a.ts", "b.ts"]);
    assert.equal(run.status, 0, run.stderr);
    const printed = JSON.parse(run.stdout);
    // assert.deepEqual(Object.keys(printed), ["scriptPath", "fixFileCount"]);
    assert.deepEqual(Object.keys(printed), ["scriptPath", "fixFileCount", "fixJobCount"]);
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
