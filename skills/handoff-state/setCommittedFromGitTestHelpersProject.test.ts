import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createProject, getSessionId, writeTranscript } from "./setCommittedFromGitTestHelpers.ts";

// function readGitOutput(folder: string, args: string[]): string {
//     const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
//     return result.stdout;
// }

// function readTranscriptText(): string {
//     return readFileSync(`${process.env.HOME}/.claude/projects/some-project/${getSessionId()}.jsonl`, "utf8");
// }

// function assertWriteTranscriptWritesOneJsonLinePerObject(): void {
//     // write two objects as a transcript
//     writeTranscript([{ a: 1 }, { b: 2 }]);
//     // the transcript file holds one JSON line for each object
//     assert.equal(readTranscriptText(), `{"a":1}\n{"b":2}\n`);
// }

// function assertWriteTranscriptWritesOnlyALineBreakForNoObjects(): void {
//     // write an empty list as a transcript
//     writeTranscript([]);
//     // the transcript file holds only a line break
//     assert.equal(readTranscriptText(), "\n");
// }

// function assertWriteTranscriptSetsHomeToANewFolder(): void {
//     // remember the home folder before the call
//     const homeBefore = process.env.HOME;
//     // write a transcript
//     writeTranscript([]);
//     // the home folder is now a different folder
//     assert.notEqual(process.env.HOME, homeBefore);
// }

// function assertCreateProjectCommitsTheFileATs(): void {
//     // make a project
//     const root = createProject();
//     // git lists only a.ts as a file of the repository
//     assert.equal(readGitOutput(root, ["ls-files"]), "a.ts\n");
// }

// function assertCreateProjectLeavesACleanTree(): void {
//     // make a project
//     const root = createProject();
//     // git reports no change
//     assert.equal(readGitOutput(root, ["status", "--porcelain"]), "");
// }

// function assertCreateProjectMakesTheIdleStateFolder(): void {
//     // make a project
//     const root = createProject();
//     // the .idleState folder exists
//     assert.equal(existsSync(`${root}/.idleState`), true);
// }

// function assertCreateProjectWritesAnEmptyTranscript(): void {
//     // make a project
//     createProject();
//     // the transcript of the session holds only a line break
//     assert.equal(readTranscriptText(), "\n");
// }

// function main(): void {
//     test("test_writeTranscript_writes_one_json_line_per_object", assertWriteTranscriptWritesOneJsonLinePerObject);
//     test("test_writeTranscript_writes_only_a_line_break_for_no_objects", assertWriteTranscriptWritesOnlyALineBreakForNoObjects);
//     test("test_writeTranscript_sets_home_to_a_new_folder", assertWriteTranscriptSetsHomeToANewFolder);
//     test("test_createProject_commits_the_file_a_ts", assertCreateProjectCommitsTheFileATs);
//     test("test_createProject_leaves_a_clean_tree", assertCreateProjectLeavesACleanTree);
//     test("test_createProject_makes_the_idle_state_folder", assertCreateProjectMakesTheIdleStateFolder);
//     test("test_createProject_writes_an_empty_transcript", assertCreateProjectWritesAnEmptyTranscript);
// }

// if (import.meta.main) {
//     main();
// }
