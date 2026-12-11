import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { createRepo, readGitOutput, readRepoFile, executeBun } from "./renameDebtTestHelper.ts";

// createRepo

// function assertCreateRepoWritesTheTextOfAFile(): void {
//     // Make a repo with one file.
//     const repo = createRepo({ "a.ts": "const a = 1;\n" });
//     // The file holds the same text.
//     assert.equal(readRepoFile(repo, "a.ts"), "const a = 1;\n");
// }

// function assertCreateRepoMakesTheFolderOfANestedFile(): void {
//     // Make a repo with a file two folders deep.
//     const repo = createRepo({ "one/two/a.ts": "x\n" });
//     // The file holds the text.
//     assert.equal(readRepoFile(repo, "one/two/a.ts"), "x\n");
// }

// function assertCreateRepoMakesAGitRepo(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // The repo has a git folder.
//     assert.equal(existsSync(`${repo}/.git`), true);
// }

// function assertCreateRepoWithNoFilesHoldsOnlyTheGitFolder(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // Git sees no file.
//     assert.deepEqual(readGitOutput(repo, ["status", "--porcelain"]), []);
// }

// function assertCreateRepoSetsTheCommitUserName(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // The user name is test.
//     assert.deepEqual(readGitOutput(repo, ["config", "user.name"]), ["test"]);
// }

// function assertCreateRepoGivesADifferentFolderEachTime(): void {
//     // Make two repos.
//     const firstRepo = createRepo({});
//     const secondRepo = createRepo({});
//     // The folders differ.
//     assert.notEqual(firstRepo, secondRepo);
// }

// function assertCreateRepoFolderNameHasASpace(): void {
//     // Make a repo with no files.
//     const repo = createRepo({});
//     // The folder name has the text "rename debt-" with a space.
//     assert.ok(repo.includes("rename debt-"));
// }

// executeBun

// function assertRunBunRunsTheScriptInTheRepoFolder(): void {
//     // Make a repo with a script that prints its folder.
//     const repo = createRepo({ "where.ts": "console.log(process.cwd());\n" });
//     // Run the script.
//     const run = executeBun(repo, `${repo}/where.ts`);
//     // The script printed the repo folder.
//     assert.equal(run.stdout, `${repo}\n`);
// }

// function assertRunBunGivesStatusZeroForAScriptThatEnds(): void {
//     // Make a repo with a script that does nothing.
//     const repo = createRepo({ "quiet.ts": "export {};\n" });
//     // Run the script.
//     const run = executeBun(repo, `${repo}/quiet.ts`);
//     // The status is zero.
//     assert.equal(run.status, 0);
// }

// function assertRunBunGivesAStatusThatIsNotZeroForAScriptThatThrows(): void {
//     // Make a repo with a script that throws.
//     const repo = createRepo({ "boom.ts": "throw new Error(\"boom\");\n" });
//     // Run the script.
//     const run = executeBun(repo, `${repo}/boom.ts`);
//     // The status is not zero and the error text is in stderr.
//     assert.notEqual(run.status, 0);
//     assert.ok(run.stderr.includes("boom"));
// }

// test("test_create_repo_writes_the_text_of_a_file", assertCreateRepoWritesTheTextOfAFile);

// test("test_create_repo_makes_the_folder_of_a_nested_file", assertCreateRepoMakesTheFolderOfANestedFile);

// test("test_create_repo_makes_a_git_repo", assertCreateRepoMakesAGitRepo);

// test("test_create_repo_with_no_files_holds_only_the_git_folder", assertCreateRepoWithNoFilesHoldsOnlyTheGitFolder);

// test("test_create_repo_sets_the_commit_user_name", assertCreateRepoSetsTheCommitUserName);

// test("test_create_repo_gives_a_different_folder_each_time", assertCreateRepoGivesADifferentFolderEachTime);

// test("test_create_repo_folder_name_has_a_space", assertCreateRepoFolderNameHasASpace);

// test("test_run_bun_runs_the_script_in_the_repo_folder", assertRunBunRunsTheScriptInTheRepoFolder);

// test("test_run_bun_gives_status_zero_for_a_script_that_ends", assertRunBunGivesStatusZeroForAScriptThatEnds);

// test("test_run_bun_gives_a_status_that_is_not_zero_for_a_script_that_throws", assertRunBunGivesAStatusThatIsNotZeroForAScriptThatThrows);
