// No test, because the function starts tmux, claude, a network call or a live model:
// - getModelReplyWithDebugLog
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { EngineInterface, HookFailure } from "claude-code";
import { logAndRethrowHookFailure, logHookFailure, wrapNextForDebugLog } from "./logHookFailure";

interface FakeEngineRecords {
    fakeEngine: EngineInterface;
    fileWrites: { path: string; text: string }[];
    processRuns: { argv: string[]; stdin: string }[];
}

function getDispatchPath(): string {
    return "/plug/../../dispatcher/dispatch.json";
}

function getUserDispatchPath(): string {
    return "/plug/../../dispatcher/user-dispatch.json";
}

function createFakeEngine(files: Record<string, string>, processExitCode: number = 0): FakeEngineRecords {
    const fileWrites: { path: string; text: string }[] = [];
    const processRuns: { argv: string[]; stdin: string }[] = [];
    async function existsFile(path: string) {
        return path in files;
    }
    async function readFile(path: string) {
        return files[path];
    }
    async function writeFile(path: string, text: string) {
        fileWrites.push({ path, text });
        files[path] = text;
    }
    async function runProcess(argv: string[], init: { stdin: string }) {
        processRuns.push({ argv, stdin: init.stdin });
        return { exitCode: processExitCode, stdout: "", stderr: "disk full" };
    }
    async function getRoot() {
        return "/work/p";
    }
    async function getSessionId() {
        return "sess-9";
    }
    async function getNow() {
        return Date.UTC(2026, 0, 2, 3, 4, 5);
    }
    const fakeEngine = {
        fs: { exists: existsFile, read: readFile, write: writeFile },
        process: { run: runProcess },
        session: { root: getRoot, id: getSessionId },
        clock: { now: getNow },
        plugin: { name: "ask-dont-dump", root: "/plug" },
    } as unknown as EngineInterface;
    return { fakeEngine, fileWrites, processRuns };
}

function createFailure(message: string | undefined): HookFailure {
    return { kind: "throw", message, budget: 1 };
}

async function nextEchoingValue(e: { value: number }) {
    return { echo: e.value };
}

async function assertLogHookFailureWritesOneLineToDatedLogFile() {
    // Create a chat with no files.
    const { fakeEngine, fileWrites } = createFakeEngine({});
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that one line went to the log file named after the day and the hook.
    expect(fileWrites).toEqual([{ path: "/work/p/.claude_hooks/logs/2026-01-02/my-hook.log", text: "2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: boom\n" }]);
}
test("test_logHookFailure_writes_one_line_to_dated_log_file", assertLogHookFailureWritesOneLineToDatedLogFile);

async function assertLogHookFailureKeepsOldLogText() {
    // Create a chat where the log file already holds one line.
    const logPath = "/work/p/.claude_hooks/logs/2026-01-02/my-hook.log";
    const { fakeEngine, fileWrites } = createFakeEngine({ [logPath]: "old line\n" });
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that the old line stays first and the new line follows it.
    expect(fileWrites[0]?.text).toBe("old line\n2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: boom\n");
}
test("test_logHookFailure_keeps_old_log_text", assertLogHookFailureKeepsOldLogText);

async function assertLogHookFailureJoinsMessageLinesWithSpaces() {
    // Create a chat with no files.
    const { fakeEngine, fileWrites } = createFakeEngine({});
    // Log a failure whose message has two lines.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("first\nsecond"));
    // Check that the log line holds the message on one line.
    expect(fileWrites[0]?.text).toBe("2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: first second\n");
}
test("test_logHookFailure_joins_message_lines_with_spaces", assertLogHookFailureJoinsMessageLinesWithSpaces);

async function assertLogHookFailureWritesEmptyMessageWhenFailureHasNone() {
    // Create a chat with no files.
    const { fakeEngine, fileWrites } = createFakeEngine({});
    // Log a failure with no message.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure(undefined));
    // Check that the message part is empty.
    expect(fileWrites[0]?.text).toBe("2026-01-02T03:04:05.000Z session=sess-9 event=turn.complete throw: \n");
}
test("test_logHookFailure_writes_empty_message_when_failure_has_none", assertLogHookFailureWritesEmptyMessageWhenFailureHasNone);

async function assertLogHookFailureWritesNoIgnoreFileWithoutGitFolder() {
    // Create a chat with no git folder.
    const { fakeEngine, fileWrites } = createFakeEngine({});
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that no write went to the ignore file.
    const writtenPaths: string[] = [];
    for (const write of fileWrites)
        writtenPaths.push(write.path);
    expect(writtenPaths).not.toContain("/work/p/.gitignore");
}
test("test_logHookFailure_writes_no_ignore_file_without_git_folder", assertLogHookFailureWritesNoIgnoreFileWithoutGitFolder);

async function assertLogHookFailureCreatesIgnoreFileWithGitFolder() {
    // Create a chat with a git folder and no ignore file.
    const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "" });
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that the ignore file holds the hooks folder line.
    expect(fileWrites[1]).toEqual({ path: "/work/p/.gitignore", text: ".claude_hooks/\n" });
}
test("test_logHookFailure_creates_ignore_file_with_git_folder", assertLogHookFailureCreatesIgnoreFileWithGitFolder);

async function assertLogHookFailureAddsLineBreakBeforeIgnoreLine() {
    // Create a chat with a git folder and an ignore file that has no final line break.
    const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules" });
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that the hooks folder line goes on its own line.
    expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
}
test("test_logHookFailure_adds_line_break_before_ignore_line", assertLogHookFailureAddsLineBreakBeforeIgnoreLine);

async function assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne() {
    // Create a chat with a git folder and an ignore file that ends with a line break.
    const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "node_modules\n" });
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that no blank line sits between the two lines.
    expect(fileWrites[1]?.text).toBe("node_modules\n.claude_hooks/\n");
}
test("test_logHookFailure_adds_no_line_break_when_ignore_file_ends_with_one", assertLogHookFailureAddsNoLineBreakWhenIgnoreFileEndsWithOne);

async function assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere() {
    // Create a chat with a git folder and an ignore file that already holds the hooks folder line.
    const { fakeEngine, fileWrites } = createFakeEngine({ "/work/p/.git": "", "/work/p/.gitignore": "a\n.claude_hooks/\nb\n" });
    // Log one failure.
    await logHookFailure(fakeEngine, "my-hook", "turn.complete", createFailure("boom"));
    // Check that only the log file was written.
    expect(fileWrites).toHaveLength(1);
}
test("test_logHookFailure_leaves_ignore_file_with_line_already_there", assertLogHookFailureLeavesIgnoreFileWithLineAlreadyThere);

async function assertLogAndRethrowHookFailureThrowsFailureMessage() {
    // Create a chat with no files.
    const { fakeEngine } = createFakeEngine({});
    // Call the function with a failure that has a message.
    const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure("boom"), event: "turn.complete" });
    // Check that it throws that message.
    await expect(rethrown).rejects.toThrow("boom");
}
test("test_logAndRethrowHookFailure_throws_failure_message", assertLogAndRethrowHookFailureThrowsFailureMessage);

async function assertLogAndRethrowHookFailureNamesEventAndKindWhenMessageIsMissing() {
    // Create a chat with no files.
    const { fakeEngine } = createFakeEngine({});
    // Call the function with a failure that has no message.
    const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure(undefined), event: "turn.complete" });
    // Check that the thrown error names the plugin, the event and the kind.
    await expect(rethrown).rejects.toThrow("ask-dont-dump turn.complete hook throw");
}
test("test_logAndRethrowHookFailure_names_event_and_kind_when_message_is_missing", assertLogAndRethrowHookFailureNamesEventAndKindWhenMessageIsMissing);

async function assertLogAndRethrowHookFailureLogsUnderPluginName() {
    // Create a chat with no files.
    const { fakeEngine, fileWrites } = createFakeEngine({});
    // Call the function and let it throw.
    const rethrown = logAndRethrowHookFailure(fakeEngine, undefined, { error: createFailure("boom"), event: "turn.complete" });
    await expect(rethrown).rejects.toThrow("boom");
    // Check that the log file carries the plugin name.
    expect(fileWrites[0]?.path).toBe("/work/p/.claude_hooks/logs/2026-01-02/ask-dont-dump.log");
}
test("test_logAndRethrowHookFailure_logs_under_plugin_name", assertLogAndRethrowHookFailureLogsUnderPluginName);

async function assertWrapNextForDebugLogReturnsSameNextWhenLoggingIsOff() {
    // Create a chat where dispatch.json turns debug logging off.
    const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
    // Wrap the next function.
    const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that the same function comes back and no line was appended.
    expect(wrapped.next).toBe(nextEchoingValue);
    expect(processRuns).toHaveLength(0);
}
test("test_wrapNextForDebugLog_returns_same_next_when_logging_is_off", assertWrapNextForDebugLogReturnsSameNextWhenLoggingIsOff);

async function assertWrapNextForDebugLogFinishDoesNothingWhenLoggingIsOff() {
    // Create a chat where dispatch.json turns debug logging off.
    const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
    // Wrap the next function and finish.
    const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    await wrapped.finish("returned");
    // Check that no line was appended.
    expect(processRuns).toHaveLength(0);
}
test("test_wrapNextForDebugLog_finish_does_nothing_when_logging_is_off", assertWrapNextForDebugLogFinishDoesNothingWhenLoggingIsOff);

async function assertWrapNextForDebugLogAppendsInputLineWhenLoggingIsOn() {
    // Create a chat where dispatch.json turns debug logging on.
    const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
    // Wrap the next function.
    await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that one line went to the debug file of the session.
    expect(processRuns).toHaveLength(1);
    expect(processRuns[0]?.argv.at(-1)).toBe("/work/p/.claude_hooks/debug/sess-9.jsonl");
    // Check that the line holds the hook input.
    const line = JSON.parse(processRuns[0]?.stdin ?? "");
    expect(line).toEqual({ time: "2026-01-02T03:04:05.000Z", source: "ask-dont-dump", hook: "my-hook", event: "turn.complete", kind: "hook.input", input: { value: 1 } });
}
test("test_wrapNextForDebugLog_appends_input_line_when_logging_is_on", assertWrapNextForDebugLogAppendsInputLineWhenLoggingIsOn);

async function assertWrapNextForDebugLogWrappedNextForwardsCallAndResult() {
    // Create a chat where debug logging is on.
    const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
    // Wrap the next function and call the wrapped one.
    const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    const result = await wrapped.next({ value: 7 });
    // Check that the result is the result of the original function.
    expect(result).toEqual({ echo: 7 });
}
test("test_wrapNextForDebugLog_wrapped_next_forwards_call_and_result", assertWrapNextForDebugLogWrappedNextForwardsCallAndResult);

async function assertWrapNextForDebugLogFinishAppendsOutputLineWithCallsAndReturn() {
    // Create a chat where debug logging is on.
    const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
    // Wrap the next function, call the wrapped one twice, and finish.
    const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    await wrapped.next({ value: 7 });
    await wrapped.next({ value: 8 });
    await wrapped.finish("returned");
    // Check that the last line holds both calls and the returned value.
    const line = JSON.parse(processRuns[1]?.stdin ?? "");
    expect(line.kind).toBe("hook.output");
    expect(line.passedToNext).toEqual([{ value: 7 }, { value: 8 }]);
    expect(line.returned).toBe("returned");
}
test("test_wrapNextForDebugLog_finish_appends_output_line_with_calls_and_return", assertWrapNextForDebugLogFinishAppendsOutputLineWithCallsAndReturn);

async function assertWrapNextForDebugLogUserFileTurnsLoggingOnOverDefaultOff() {
    // Create a chat where the user file turns logging on and dispatch.json turns it off.
    const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: '{ "debugLoggingEnabled": true }', [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
    // Wrap the next function.
    await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that a line was appended.
    expect(processRuns).toHaveLength(1);
}
test("test_wrapNextForDebugLog_user_file_turns_logging_on_over_default_off", assertWrapNextForDebugLogUserFileTurnsLoggingOnOverDefaultOff);

async function assertWrapNextForDebugLogUserFileTurnsLoggingOffOverDefaultOn() {
    // Create a chat where the user file turns logging off and dispatch.json turns it on.
    const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: '{ "debugLoggingEnabled": false }', [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
    // Wrap the next function.
    await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that no line was appended.
    expect(processRuns).toHaveLength(0);
}
test("test_wrapNextForDebugLog_user_file_turns_logging_off_over_default_on", assertWrapNextForDebugLogUserFileTurnsLoggingOffOverDefaultOn);

async function assertWrapNextForDebugLogUserFileWithoutSettingUsesDefault() {
    // Create a chat where the user file has no setting and dispatch.json turns logging on.
    const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: "{}", [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
    // Wrap the next function.
    await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that a line was appended.
    expect(processRuns).toHaveLength(1);
}
test("test_wrapNextForDebugLog_user_file_without_setting_uses_default", assertWrapNextForDebugLogUserFileWithoutSettingUsesDefault);

async function assertWrapNextForDebugLogThrowsWhenDispatchHasNoSetting() {
    // Create a chat where dispatch.json has no debug setting and there is no user file.
    const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: "{}" });
    // Wrap the next function.
    const wrapping = wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that it throws.
    await expect(wrapping).rejects.toThrow("dispatch.json has no debugLoggingEnabled");
}
test("test_wrapNextForDebugLog_throws_when_dispatch_has_no_setting", assertWrapNextForDebugLogThrowsWhenDispatchHasNoSetting);

async function assertWrapNextForDebugLogThrowsWhenAppendFails() {
    // Create a chat where debug logging is on and the append command fails.
    const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' }, 1);
    // Wrap the next function.
    const wrapping = wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, nextEchoingValue);
    // Check that it throws and names the error text of the command.
    await expect(wrapping).rejects.toThrow("disk full");
}
test("test_wrapNextForDebugLog_throws_when_append_fails", assertWrapNextForDebugLogThrowsWhenAppendFails);
