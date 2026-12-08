import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, statSync } from "node:fs";
import { buildBodyFromLog, createFolder, getCopyPath, getPromptsFolder } from "./skillBodyTestHelper.ts";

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

// Obsolete: the skill body writes no workflow copy.
// function assertBuildBodyFromLogWritesTheWorkflowCopyForAShortPath(): void {
//     // Build a body for one short path.
//     const { repo } = buildBodyFromLog("", ["a.ts"], []);
//     // The workflow copy exists.
//     assert.equal(existsSync(getCopyPath(repo)), true);
// }

function assertBuildBodyFromLogWritesNoWorkflowCopyForALongPath(): void {
    // Build a body for one long path.
    const { repo } = buildBodyFromLog("", [], ["long.ts"]);
    // The workflow copy does not exist yet.
    assert.equal(existsSync(getCopyPath(repo)), false);
}

// Obsolete: startLap.ts lists the files to split.
// function assertBuildBodyFromLogNamesTheLongPathInTheBody(): void {
//     // Build a body for one long path.
//     const { body, repo } = buildBodyFromLog("", [], ["long.ts"]);
//     // The body names the long file with its full path.
//     assert.ok(body.includes(`${repo}/long.ts`));
// }

function assertBuildBodyFromLogDoesNotNameAShortPathAsAFileToSplit(): void {
    // Build a body for one short path.
    const { body, repo } = buildBodyFromLog("", ["short.ts"], []);
    // The body has no job that holds the short file path.
    assert.equal(body.includes(`Job for \`${repo}/short.ts\``), false);
}

function assertBuildBodyFromLogThrowsForCommandTextThatIsNotANumber(): void {
    // Build a body with command text that is not a number.  The build throws.
    assert.throws(buildBodyFromLog.bind(null, "abc", ["a.ts"], []));
}

test("test_create_folder_makes_a_folder_that_exists", assertCreateFolderMakesAFolderThatExists);

test("test_create_folder_makes_a_git_repo", assertCreateFolderMakesAGitRepo);

test("test_create_folder_gives_a_different_folder_each_time", assertCreateFolderGivesADifferentFolderEachTime);

test("test_create_folder_name_has_a_space", assertCreateFolderNameHasASpace);

test("test_get_copy_path_gives_the_path_of_the_workflow_copy_in_the_repo", assertGetCopyPathGivesThePathOfTheWorkflowCopyInTheRepo);

test("test_get_prompts_folder_gives_the_prompts_folder_in_the_repo", assertGetPromptsFolderGivesThePromptsFolderInTheRepo);

test("test_build_body_from_log_gives_a_log_path_next_to_the_repo", assertBuildBodyFromLogGivesALogPathNextToTheRepo);

test("test_build_body_from_log_gives_a_body_that_holds_the_repo_folder", assertBuildBodyFromLogGivesABodyThatHoldsTheRepoFolder);

// test("test_build_body_from_log_writes_the_workflow_copy_for_a_short_path", assertBuildBodyFromLogWritesTheWorkflowCopyForAShortPath);

test("test_build_body_from_log_writes_no_workflow_copy_for_a_long_path", assertBuildBodyFromLogWritesNoWorkflowCopyForALongPath);

// test("test_build_body_from_log_names_the_long_path_in_the_body", assertBuildBodyFromLogNamesTheLongPathInTheBody);

test("test_build_body_from_log_does_not_name_a_short_path_as_a_file_to_split", assertBuildBodyFromLogDoesNotNameAShortPathAsAFileToSplit);

test("test_build_body_from_log_throws_for_command_text_that_is_not_a_number", assertBuildBodyFromLogThrowsForCommandTextThatIsNotANumber);
