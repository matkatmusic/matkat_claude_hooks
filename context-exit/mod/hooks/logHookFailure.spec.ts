// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // No test, because the function starts tmux, claude, a network call or a live model: - getModelReplyWithDebugLog
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createFailure, createFakeEngine } from "./logFailureTestHelpers";
// import { logAndRethrowHookFailure, logHookFailure } from "./logHookFailure";
// async function assertLogHookFailureWritesOneLineToDatedLogFile() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that one line went to the log file named after the day and the hook.
//     expect(fileWrites).toEqual([{ path: "/work/p/.claude_hooks/logs/2026-01-02/my-hook.log", text: "2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: boom\n" }]);
// }
// test("test_logHookFailure_writes_one_line_to_dated_log_file", assertLogHookFailureWritesOneLineToDatedLogFile);
// async function assertLogHookFailureKeepsOldLogText() {
//     // Create a chat where the log file already holds one line.
//     const logPath = "/work/p/.claude_hooks/logs/2026-01-02/my-hook.log";
//     const { fakeEngine, fileWrites } = createFakeEngine({ [logPath]: "old line\n" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that the old line stays first and the new line follows it.
//     expect(fileWrites[0]?.text).toBe("old line\n2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: boom\n");
// }
// test("test_logHookFailure_keeps_old_log_text", assertLogHookFailureKeepsOldLogText);
// async function assertLogHookFailureJoinsMessageLinesWithSpaces() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Log a failure whose message has two lines.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("first\nsecond"));
//     // Check that the log line holds the message on one line.
//     expect(fileWrites[0]?.text).toBe("2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: first second\n");
// }
// test("test_logHookFailure_joins_message_lines_with_spaces", assertLogHookFailureJoinsMessageLinesWithSpaces);
// async function assertLogHookFailureWritesEmptyMessageWhenFailureHasNone() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Log a failure with no message.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure(undefined));
//     // Check that the message part is empty.
//     expect(fileWrites[0]?.text).toBe("2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: \n");
// }
// test("test_logHookFailure_writes_empty_message_when_failure_has_none", assertLogHookFailureWritesEmptyMessageWhenFailureHasNone);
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
// async function assertLogHookFailureCreatesIgnoreFileWithGitFolder() {
//     // Create a chat with a git folder and no ignore file.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that the ignore file holds the hooks folder line.
//     expect(fileWrites[1]).toEqual({ path: "/work/p/.gitignore", text: ".claude_hooks/\n" });
// }
// test("test_logHookFailure_creates_ignore_file_with_git_folder", assertLogHookFailureCreatesIgnoreFileWithGitFolder);
// async function assertLogHookFailureAddsLineBreakBeforeIgnoreLine() {
//     // Create a chat with a git folder and an ignore file that has no final line break.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that the hooks folder line goes on its own line.
//     expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
// }
// test("test_logHookFailure_adds_line_break_before_ignore_line", assertLogHookFailureAddsLineBreakBeforeIgnoreLine);
// async function assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne() {
//     // Create a chat with a git folder and an ignore file that ends with a line break.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules\n" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that no blank line sits between the two lines.
//     expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
// }
// test("test_logHookFailure_adds_no_line_break_when_ignore_file_ends_with_one", assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne);
// async function assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere() {
//     // Create a chat with a git folder and an ignore file that already holds the hooks folder line.
//     const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "a\n.claude_hooks/\nb\n" });
//     // Log one failure.
//     await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
//     // Check that only the log file was written.
//     expect(fileWrites).toHaveLength(1);
// }
// test("test_logHookFailure_leaves_ignore_file_with_line_already_there", assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere);
// async function assertLogAndRethrowHookFailureThrowsFailureMessage() {
//     // Create a chat with no files.
//     const { fakeEngine } = createFakeEngine({});
//     // Call the function with a failure that has a message.
//     const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure("boom"), event: "turn.complete" });
//     // Check that it throws that message.
//     await expect(rethrown).rejects.toThrow("boom");
// }
// test("test_logAndRethrowHookFailure_throws_failure_message", assertLogAndRethrowHookFailureThrowsFailureMessage);
// async function assertLogAndRethrowHookFailureNamesEventAndKindWhenMessageIsMissing() {
//     // Create a chat with no files.
//     const { fakeEngine } = createFakeEngine({});
//     // Call the function with a failure that has no message.
//     const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure(undefined), event: "turn.complete" });
//     // Check that the thrown error names the plugin, the event and the kind.
//     await expect(rethrown).rejects.toThrow("context-exit turn.complete hook throw");
// }
// test("test_logAndRethrowHookFailure_names_event_and_kind_when_message_is_missing", assertLogAndRethrowHookFailureNamesEventAndKindWhenMessageIsMissing);
// async function assertLogAndRethrowHookFailureLogsUnderPluginName() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Call the function and let it throw.
//     const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure("boom"), event: "turn.complete" });
//     await expect(rethrown).rejects.toThrow("boom");
//     // Check that the log file carries the plugin name.
//     expect(fileWrites[0]?.path).toBe("/work/p/.claude_hooks/logs/2026-01-02/context-exit.log");
// }
// test("test_logAndRethrowHookFailure_logs_under_plugin_name", assertLogAndRethrowHookFailureLogsUnderPluginName);
//
