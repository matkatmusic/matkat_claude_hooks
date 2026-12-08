import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, statSync } from "node:fs";
import { buildBodyFromLog, createFolder, getCopyPath, getMaxFileLines, getPromptsFolder, writeDebtLog } from "./skillBodyTestHelper.ts";

function readLog(logPath: string): { files: Record<string, number>; total: number; details: Record<string, { eslintLines: number[]; eslintMessages: string[]; longCommentLines: number[]; lineCount: number; missingTest: boolean }> } {
    return JSON.parse(readFileSync(logPath, "utf8"));
}

// createFolder

function assertCreateFolderMakesAFolderThatExists(): void {
    // Make a folder.
    const folder = createFolder();
    // It is a folder on the disk.
    assert.equal(statSync(folder).isDirectory(), true);
}

function assertCreateFolderMakesAGitRepo(): void {
    // Make a folder.
    const folder = createFolder();
    // It has a git folder.
    assert.equal(existsSync(`${folder}/.git`), true);
}

function assertCreateFolderGivesADifferentFolderEachTime(): void {
    // Make two folders.
    const firstFolder = createFolder();
    const secondFolder = createFolder();
    // The two paths differ.
    assert.notEqual(firstFolder, secondFolder);
}

function assertCreateFolderNameHasASpace(): void {
    // Make a folder.
    const folder = createFolder();
    // The folder name has the text "clear debt body-" with spaces.
    assert.ok(folder.includes("clear debt body-"));
}

// writeDebtLog

function assertWriteDebtLogWritesEachSourceFile(): void {
    // Make a folder, then write a log for one short path and one long path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], ["long.ts"]);
    // Both source files hold the text x.
    assert.equal(readFileSync(`${repo}/short.ts`, "utf8"), "x\n");
    assert.equal(readFileSync(`${repo}/long.ts`, "utf8"), "x\n");
}

function assertWriteDebtLogGivesEachPathOneItem(): void {
    // Make a folder, then write a log for one short path and one long path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], ["long.ts"]);
    // Each path has one item in the log.
    assert.deepEqual(readLog(`${repo}/log.json`).files, { "short.ts": 1, "long.ts": 1 });
}

function assertWriteDebtLogTotalIsTheNumberOfPaths(): void {
    // Make a folder, then write a log for two short paths and one long path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, ["a.ts", "b.ts"], ["long.ts"]);
    // The total is 3.
    assert.equal(readLog(`${repo}/log.json`).total, 3);
}

function assertWriteDebtLogGivesAShortPathALineCountOfTen(): void {
    // Make a folder, then write a log for one short path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], []);
    // The line count is 10.
    assert.equal(readLog(`${repo}/log.json`).details["short.ts"].lineCount, 10);
}

function assertWriteDebtLogGivesALongPathOneLineMoreThanTheLimit(): void {
    // Make a folder, then write a log for one long path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, [], ["long.ts"]);
    // The line count is one more than the limit.
    assert.equal(readLog(`${repo}/log.json`).details["long.ts"].lineCount, getMaxFileLines() + 1);
}

function assertWriteDebtLogGivesEachPathOneEslintLineAndNoMissingTest(): void {
    // Make a folder, then write a log for one short path.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, ["short.ts"], []);
    // The detail has one eslint line and holds no missing test.
    const detail = readLog(`${repo}/log.json`).details["short.ts"];
    assert.deepEqual(detail.eslintLines, [1]);
    assert.equal(detail.missingTest, false);
}

function assertWriteDebtLogWithNoPathsWritesAnEmptyLog(): void {
    // Make a folder, then write a log for no paths.
    const repo = createFolder();
    writeDebtLog(repo, `${repo}/log.json`, [], []);
    // The log has no file, a total of 0, and no detail.
    assert.deepEqual(readLog(`${repo}/log.json`), { files: {}, total: 0, details: {} });
}

function assertWriteDebtLogThrowsForAPathInAFolderThatDoesNotExist(): void {
    // Make a folder.
    const repo = createFolder();
    // A path in a missing folder throws.
    assert.throws(writeDebtLog.bind(null, repo, `${repo}/log.json`, ["missing/a.ts"], []), /ENOENT/);
}

// getCopyPath

function assertGetCopyPathGivesThePathOfTheWorkflowCopyInTheRepo(): void {
    // Ask for the copy path of a repo.
    const copyPath = getCopyPath("/some/repo");
    // The path is in the hooks folder of the repo.
    assert.equal(copyPath, "/some/repo/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js");
}

// getPromptsFolder

function assertGetPromptsFolderGivesThePromptsFolderInTheRepo(): void {
    // Ask for the prompts folder of a repo.
    const promptsFolder = getPromptsFolder("/some/repo");
    // The path is in the hooks folder of the repo.
    assert.equal(promptsFolder, "/some/repo/.claude_hooks/clear-debt-ratchet/prompts");
}

// buildBodyFromLog

function assertBuildBodyFromLogGivesALogPathNextToTheRepo(): void {
    // Build a body for one short path.
    const { repo, logPath } = buildBodyFromLog("", ["a.ts"], []);
    // The log path is in the repo folder and the log exists.
    assert.equal(logPath, `${repo}/log.json`);
    assert.equal(existsSync(logPath), true);
}

function assertBuildBodyFromLogGivesABodyThatHoldsTheRepoFolder(): void {
    // Build a body for one short path.
    const { body, repo } = buildBodyFromLog("", ["a.ts"], []);
    // The body names the repo folder.
    assert.ok(body.includes(repo));
}

function assertBuildBodyFromLogWritesTheWorkflowCopyForAShortPath(): void {
    // Build a body for one short path.
    const { repo } = buildBodyFromLog("", ["a.ts"], []);
    // The workflow copy exists.
    assert.equal(existsSync(getCopyPath(repo)), true);
}

function assertBuildBodyFromLogWritesNoWorkflowCopyForALongPath(): void {
    // Build a body for one long path.
    const { repo } = buildBodyFromLog("", [], ["long.ts"]);
    // The workflow copy does not exist yet.
    assert.equal(existsSync(getCopyPath(repo)), false);
}

function assertBuildBodyFromLogNamesTheLongPathInTheBody(): void {
    // Build a body for one long path.
    const { body, repo } = buildBodyFromLog("", [], ["long.ts"]);
    // The body names the long file with its full path.
    assert.ok(body.includes(`${repo}/long.ts`));
}

function assertBuildBodyFromLogDoesNotNameAShortPathAsAFileToSplit(): void {
    // Build a body for one short path.
    const { body, repo } = buildBodyFromLog("", ["short.ts"], []);
    // The body has no job that holds the short file path.
    assert.equal(body.includes(`Job for \`${repo}/short.ts\``), false);
}

function assertBuildBodyFromLogThrowsForCommandTextThatIsNotANumber(): void {
    // Build a body with command text that is not a number.
    // The build throws.
    assert.throws(buildBodyFromLog.bind(null, "abc", ["a.ts"], []));
}

test("test_create_folder_makes_a_folder_that_exists", assertCreateFolderMakesAFolderThatExists);

test("test_create_folder_makes_a_git_repo", assertCreateFolderMakesAGitRepo);

test("test_create_folder_gives_a_different_folder_each_time", assertCreateFolderGivesADifferentFolderEachTime);

test("test_create_folder_name_has_a_space", assertCreateFolderNameHasASpace);

test("test_write_debt_log_writes_each_source_file", assertWriteDebtLogWritesEachSourceFile);

test("test_write_debt_log_gives_each_path_one_item", assertWriteDebtLogGivesEachPathOneItem);

test("test_write_debt_log_total_is_the_number_of_paths", assertWriteDebtLogTotalIsTheNumberOfPaths);

test("test_write_debt_log_gives_a_short_path_a_line_count_of_ten", assertWriteDebtLogGivesAShortPathALineCountOfTen);

test("test_write_debt_log_gives_a_long_path_one_line_more_than_the_limit", assertWriteDebtLogGivesALongPathOneLineMoreThanTheLimit);

test("test_write_debt_log_gives_each_path_one_eslint_line_and_no_missing_test", assertWriteDebtLogGivesEachPathOneEslintLineAndNoMissingTest);

test("test_write_debt_log_with_no_paths_writes_an_empty_log", assertWriteDebtLogWithNoPathsWritesAnEmptyLog);

test("test_write_debt_log_throws_for_a_path_in_a_folder_that_does_not_exist", assertWriteDebtLogThrowsForAPathInAFolderThatDoesNotExist);

test("test_get_copy_path_gives_the_path_of_the_workflow_copy_in_the_repo", assertGetCopyPathGivesThePathOfTheWorkflowCopyInTheRepo);

test("test_get_prompts_folder_gives_the_prompts_folder_in_the_repo", assertGetPromptsFolderGivesThePromptsFolderInTheRepo);

test("test_build_body_from_log_gives_a_log_path_next_to_the_repo", assertBuildBodyFromLogGivesALogPathNextToTheRepo);

test("test_build_body_from_log_gives_a_body_that_holds_the_repo_folder", assertBuildBodyFromLogGivesABodyThatHoldsTheRepoFolder);

test("test_build_body_from_log_writes_the_workflow_copy_for_a_short_path", assertBuildBodyFromLogWritesTheWorkflowCopyForAShortPath);

test("test_build_body_from_log_writes_no_workflow_copy_for_a_long_path", assertBuildBodyFromLogWritesNoWorkflowCopyForALongPath);

test("test_build_body_from_log_names_the_long_path_in_the_body", assertBuildBodyFromLogNamesTheLongPathInTheBody);

test("test_build_body_from_log_does_not_name_a_short_path_as_a_file_to_split", assertBuildBodyFromLogDoesNotNameAShortPathAsAFileToSplit);

test("test_build_body_from_log_throws_for_command_text_that_is_not_a_number", assertBuildBodyFromLogThrowsForCommandTextThatIsNotANumber);
