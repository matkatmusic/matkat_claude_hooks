import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { executeDebtWalkStart } from "./debtWalkTestHelpers.ts";
import { buildPythonRepoFiles, buildTypeScriptRepoFiles, executeRenameCommand, listCommandLinesOfPrompt, readPromptTextOfWalk } from "./debtRenameWalkTestHelpers.ts";

test("test_a_walk_gives_a_prompt_file_with_one_rename_command_for_the_snake_case_typescript_function", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles(buildTypeScriptRepoFiles());
    const run = executeDebtWalkStart("renameTsWalk", repo);
    assert.match(run.stdout, /block: B_FIX_DEBT/);
    const commandLines = listCommandLinesOfPrompt(readPromptTextOfWalk(run.stdout));
    assert.equal(commandLines.length, 1);
    assert.match(commandLines[0], new RegExp(`^bun --cwd='${repo}' ".*/skills/clear-debt-ratchet/renameExportedFunction.ts" '${join(repo, "a.ts")}' 'get_user_name' NEW_NAME$`));
});

test("test_the_rename_command_of_the_prompt_file_renames_the_typescript_function_and_its_importer", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles(buildTypeScriptRepoFiles());
    const run = executeDebtWalkStart("renameTsRunWalk", repo);
    const commandLine = listCommandLinesOfPrompt(readPromptTextOfWalk(run.stdout))[0];
    const renameRun = executeRenameCommand(commandLine, "getUserName");
    assert.equal(renameRun.status, 0, renameRun.stderr);
    assert.equal(readFileSync(join(repo, "a.ts"), "utf8").includes("export function getUserName()"), true);
    assert.equal(readFileSync(join(repo, "b.ts"), "utf8").includes("return getUserName();"), true);
});

test("test_the_rename_command_of_the_prompt_file_renames_the_python_function_and_its_importer", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles(buildPythonRepoFiles());
    const run = executeDebtWalkStart("renamePyRunWalk", repo);
    const commandLine = listCommandLinesOfPrompt(readPromptTextOfWalk(run.stdout))[0];
    const renameRun = executeRenameCommand(commandLine, "getUserName");
    assert.equal(renameRun.status, 0, renameRun.stderr);
    assert.equal(readFileSync(join(repo, "a.py"), "utf8").includes("def getUserName():"), true);
    assert.equal(readFileSync(join(repo, "b.py"), "utf8").includes("return getUserName()"), true);
});
