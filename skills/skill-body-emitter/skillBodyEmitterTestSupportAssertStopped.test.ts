import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { assertStopped, createFolder, createRepo, getFullBodyMark } from "./skillBodyEmitterTestSupport.ts";

// function assertAssertStoppedAcceptsAStopBody(): void {
//     // a stop body names the reason path and leaves no files
//     const repo = createFolder();
//     const reasonPath = "/some/reason/SKILL.md";
//     // the check does not throw
//     assertStopped(`stopped: ${reasonPath}`, repo, reasonPath);
// }

// function assertAssertStoppedRejectsABodyWithTheFullBodyMark(): void {
//     // a body holds the full body mark
//     const repo = createFolder();
//     const reasonPath = "/some/reason/SKILL.md";
//     const body = `${reasonPath} ${getFullBodyMark()}`;
//     function assertBody(): void {
//         assertStopped(body, repo, reasonPath);
//     }
//     // the check throws
//     assert.throws(assertBody);
// }

// function assertAssertStoppedRejectsABodyWithoutTheReasonPath(): void {
//     // a body does not name the reason path
//     const repo = createFolder();
//     function assertBody(): void {
//         assertStopped("stopped", repo, "/some/reason/SKILL.md");
//     }
//     // the check throws
//     assert.throws(assertBody);
// }

// function assertAssertStoppedRejectsARepoWithAHooksFolder(): void {
//     // the repo holds a .claude_hooks folder
//     const repo = createFolder();
//     mkdirSync(join(repo, ".claude_hooks"));
//     function assertBody(): void {
//         assertStopped("stopped /r", repo, "/r");
//     }
//     // the check throws
//     assert.throws(assertBody);
// }

// function assertAssertStoppedRejectsARepoWithAGitignoreFile(): void {
//     // the repo holds a .gitignore file
//     const repo = createRepo();
//     mkdirSync(join(repo, ".gitignore"));
//     function assertBody(): void {
//         assertStopped("stopped /r", repo, "/r");
//     }
//     // the check throws
//     assert.throws(assertBody);
// }

// function main(): void {
//     test("test_assert_stopped_accepts_a_stop_body", assertAssertStoppedAcceptsAStopBody);
//     test("test_assert_stopped_rejects_a_body_with_the_full_body_mark", assertAssertStoppedRejectsABodyWithTheFullBodyMark);
//     test("test_assert_stopped_rejects_a_body_without_the_reason_path", assertAssertStoppedRejectsABodyWithoutTheReasonPath);
//     test("test_assert_stopped_rejects_a_repo_with_a_hooks_folder", assertAssertStoppedRejectsARepoWithAHooksFolder);
//     test("test_assert_stopped_rejects_a_repo_with_a_gitignore_file", assertAssertStoppedRejectsARepoWithAGitignoreFile);
// }

// if (import.meta.main) {
//     main();
// }
