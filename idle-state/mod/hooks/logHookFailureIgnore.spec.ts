// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { logHookFailure } from "./logHookFailure";
// import { createFailure, createFakeEngine } from "./logHookFailureStubs";
//
// async function assertLogHookFailureWritesNoIgnoreFileWithoutGitFolder() {
//     // Create a chat with no git folder.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that no write went to the ignore file.
//     const writtenPaths: string[] = [];
//     for (const write of fileWrites)
//         writtenPaths.push(write.path);
//     expect(writtenPaths).not.toContain("/work/p/.gitignore");
// }
// test("test_logHookFailure_writes_no_ignore_file_without_git_folder", assertLogHookFailureWritesNoIgnoreFileWithoutGitFolder);
//
// async function assertLogHookFailureCreatesIgnoreFileWithGitFolder() {
//     // Create a chat with a git folder and no ignore file.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that the ignore file holds the hooks folder line.
//     expect(fileWrites[1]).toEqual({ path: "/work/p/.gitignore", text: ".claude_hooks/\n" });
// }
// test("test_logHookFailure_creates_ignore_file_with_git_folder", assertLogHookFailureCreatesIgnoreFileWithGitFolder);
//
// async function assertLogHookFailureAddsLineBreakBeforeIgnoreLine() {
//     // Create a chat with a git folder and an ignore file that has no final line break.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that the hooks folder line goes on its own line.
//     expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
// }
// test("test_logHookFailure_adds_line_break_before_ignore_line", assertLogHookFailureAddsLineBreakBeforeIgnoreLine);
//
// async function assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne() {
//     // Create a chat with a git folder and an ignore file that ends with a line break.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules\n" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that no blank line sits between the two lines.
//     expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
// }
// test("test_logHookFailure_adds_no_line_break_when_ignore_file_ends_with_one", assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne);
//
// async function assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere() {
//     // Create a chat with a git folder and an ignore file that already holds the hooks folder line.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "a\n.claude_hooks/\nb\n" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that only the log file was written.
//     expect(fileWrites).toHaveLength(1);
// }
// test("test_logHookFailure_leaves_ignore_file_with_line_already_there", assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere);
//
