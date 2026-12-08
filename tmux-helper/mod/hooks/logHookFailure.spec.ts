// No test, because the function starts tmux, claude, a network call or a live model:
// - getModelReplyWithDebugLog
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { EngineInterface, HookFailure } from 'claude-code';
import { logHookFailure, logAndRethrowHookFailure, wrapNextForDebugLog } from './logHookFailure';

interface FakeEngineOptions { files?: Record<string, string>; exitCode?: number }
interface ProcessCall { command: string[]; stdin: string }

function createFakeFileSystem(files: Map<string, string>) {
    async function existsFile(path: string) {
        return files.has(path);
    }
    async function readFile(path: string) {
        const text = files.get(path);
        if (text === undefined)
            throw new Error(`unexpected read of ${path}`);
        return text;
    }
    async function writeFile(path: string, text: string) {
        files.set(path, text);
    }
    return { exists: existsFile, read: readFile, write: writeFile };
}

function createFakeProcess(exitCode: number, processCalls: ProcessCall[]) {
    async function executeProcess(command: string[], runOptions: { stdin: string }) {
        processCalls.push({ command, stdin: runOptions.stdin });
        return { exitCode, stderr: 'process failed' };
    }
    return { run: executeProcess };
}

function createFakeEngine(options: FakeEngineOptions = {}) {
    const files = new Map(Object.entries(options.files ?? {}));
    const processCalls: ProcessCall[] = [];
    async function getRoot() { return '/work/p'; }
    async function getSessionId() { return 'sess-9'; }
    async function getNow() { return Date.UTC(2026, 0, 2, 3, 4, 5); }
    const engine = {
        plugin: { name: 'demo-plugin', root: '/plug' },
        session: { root: getRoot, id: getSessionId },
        clock: { now: getNow },
        fs: createFakeFileSystem(files),
        process: createFakeProcess(options.exitCode ?? 0, processCalls),
    } as unknown as EngineInterface;
    return { engine, files, processCalls };
}

function getFailure(message?: string): HookFailure {
    return { kind: 'throw', message, budget: 0 } as HookFailure;
}

function getDispatcherPath(fileName: string): string {
    return `/plug/../../dispatcher/${fileName}`;
}

async function getUnusedNext(e: string): Promise<string> {
    return e;
}

async function assertLogHookFailureWritesOneLineUnderTheDatedLogPath() {
    // An engine with no files and no git folder.
    const { engine, files } = createFakeEngine();
    // Log one failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // The log file holds one line with the time, the session, the event, the kind and the message.
    const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
    expect(logText).toEqual('2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: bad\n');
}

test('test_logHookFailure_writes_one_line_under_the_dated_log_path', assertLogHookFailureWritesOneLineUnderTheDatedLogPath);

async function assertLogHookFailureKeepsTheOldLogText() {
    // A log file that already holds one line.
    const logPath = '/work/p/.claude_hooks/logs/2026-01-02/myHook.log';
    const { engine, files } = createFakeEngine({ files: { [logPath]: 'old line\n' } });
    // Log one more failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // The old line stays first and the new line follows it.
    expect(files.get(logPath)!.startsWith('old line\n2026-01-02T03:04:05.000Z')).toEqual(true);
}

test('test_logHookFailure_keeps_the_old_log_text', assertLogHookFailureKeepsTheOldLogText);

async function assertLogHookFailureReplacesLineBreaksInTheMessage() {
    // An engine with no files.
    const { engine, files } = createFakeEngine();
    // Log a failure whose message has two lines.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('first\nsecond'));
    // The log holds one line, and the line break became a space.
    const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
    expect(logText!.endsWith('throw: first second\n')).toEqual(true);
}

test('test_logHookFailure_replaces_line_breaks_in_the_message', assertLogHookFailureReplacesLineBreaksInTheMessage);

async function assertLogHookFailureWritesEmptyTextForMissingMessage() {
    // An engine with no files.
    const { engine, files } = createFakeEngine();
    // Log a failure with no message.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure(undefined));
    // The line ends after the kind and the colon and the space.
    const logText = files.get('/work/p/.claude_hooks/logs/2026-01-02/myHook.log');
    expect(logText!.endsWith('throw: \n')).toEqual(true);
}

test('test_logHookFailure_writes_empty_text_for_missing_message', assertLogHookFailureWritesEmptyTextForMissingMessage);

async function assertLogHookFailureCreatesGitignoreWhenGitFolderExists() {
    // A project with a git folder and no .gitignore file.
    const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '' } });
    // Log one failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // The new .gitignore file holds the ignore line.
    expect(files.get('/work/p/.gitignore')).toEqual('.claude_hooks/\n');
}

test('test_logHookFailure_creates_gitignore_when_git_folder_exists', assertLogHookFailureCreatesGitignoreWhenGitFolderExists);

async function assertLogHookFailureSkipsGitignoreWithoutGitFolder() {
    // A project with no git folder.
    const { engine, files } = createFakeEngine();
    // Log one failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // No .gitignore file exists.
    expect(files.has('/work/p/.gitignore')).toEqual(false);
}

test('test_logHookFailure_skips_gitignore_without_git_folder', assertLogHookFailureSkipsGitignoreWithoutGitFolder);

async function assertLogHookFailureDoesNotRepeatTheIgnoreLine() {
    // A project whose .gitignore already holds the ignore line.
    const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '', '/work/p/.gitignore': 'node_modules\n.claude_hooks/\n' } });
    // Log one failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // The .gitignore file does not change.
    expect(files.get('/work/p/.gitignore')).toEqual('node_modules\n.claude_hooks/\n');
}

test('test_logHookFailure_does_not_repeat_the_ignore_line', assertLogHookFailureDoesNotRepeatTheIgnoreLine);

async function assertLogHookFailureAddsLineBreakBeforeIgnoreLine() {
    // A project whose .gitignore has text with no final line break.
    const { engine, files } = createFakeEngine({ files: { '/work/p/.git': '', '/work/p/.gitignore': 'node_modules' } });
    // Log one failure.
    await logHookFailure(engine, 'myHook', 'session.start', getFailure('bad'));
    // The ignore line starts on a new line.
    expect(files.get('/work/p/.gitignore')).toEqual('node_modules\n.claude_hooks/\n');
}

test('test_logHookFailure_adds_line_break_before_ignore_line', assertLogHookFailureAddsLineBreakBeforeIgnoreLine);

async function assertLogAndRethrowWritesTheLogAndThrowsTheMessage() {
    // An engine with no files.
    const { engine, files } = createFakeEngine();
    // Call the function with a failure that has a message.
    const rethrown = logAndRethrowHookFailure(engine, new Error('ignored'), { error: getFailure('bad'), event: 'session.start' });
    // The function throws an error that holds the failure message.
    await expect(rethrown).rejects.toThrow('bad');
    // The log file named for the plugin holds the failure.
    expect(files.has('/work/p/.claude_hooks/logs/2026-01-02/demo-plugin.log')).toEqual(true);
}

test('test_logAndRethrowHookFailure_writes_the_log_and_throws_the_message', assertLogAndRethrowWritesTheLogAndThrowsTheMessage);

async function assertLogAndRethrowNamesPluginEventAndKindWithoutMessage() {
    // An engine with no files.
    const { engine } = createFakeEngine();
    // Call the function with a failure that has no message.
    const rethrown = logAndRethrowHookFailure(engine, new Error('ignored'), { error: getFailure(undefined), event: 'session.start' });
    // The thrown error names the plugin, the event and the kind.
    await expect(rethrown).rejects.toThrow('demo-plugin session.start hook throw');
}

test('test_logAndRethrowHookFailure_names_plugin_event_and_kind_without_message', assertLogAndRethrowNamesPluginEventAndKindWithoutMessage);

async function assertWrapNextReturnsTheSameNextWhenDebugIsOff() {
    // The dispatcher defaults turn debug logging off.
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":false}' } });
    // Wrap a next function.
    const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    // The same function comes back, and finishing writes nothing.
    expect(debugLog.next).toBe(getUnusedNext);
    await debugLog.finish('returned');
    expect(processCalls).toHaveLength(0);
}

test('test_wrapNextForDebugLog_returns_the_same_next_when_debug_is_off', assertWrapNextReturnsTheSameNextWhenDebugIsOff);

async function assertWrapNextUserFileOverridesTheDefault() {
    // The defaults turn debug logging on, and the user file turns it off.
    const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}', [getDispatcherPath('user-dispatch.json')]: '{"debugLoggingEnabled":false}' };
    const { engine, processCalls } = createFakeEngine({ files });
    // Wrap a next function.
    const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    // Debug logging is off, so nothing is written.
    expect(debugLog.next).toBe(getUnusedNext);
    expect(processCalls).toHaveLength(0);
}

test('test_wrapNextForDebugLog_user_file_overrides_the_default', assertWrapNextUserFileOverridesTheDefault);

async function assertWrapNextUserFileWithoutSettingUsesTheDefault() {
    // The defaults turn debug logging on, and the user file has no debug setting.
    const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}', [getDispatcherPath('user-dispatch.json')]: '{}' };
    const { engine, processCalls } = createFakeEngine({ files });
    // Wrap a next function.
    await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    // Debug logging is on, so one line is written.
    expect(processCalls).toHaveLength(1);
}

test('test_wrapNextForDebugLog_user_file_without_setting_uses_the_default', assertWrapNextUserFileWithoutSettingUsesTheDefault);

async function assertWrapNextThrowsWhenDefaultsHaveNoSetting() {
    // The defaults file has no debug setting and no user file exists.
    const { engine } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{}' } });
    // Wrapping a next function throws.
    const wrapped = wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    await expect(wrapped).rejects.toThrow('debugLoggingEnabled');
}

test('test_wrapNextForDebugLog_throws_when_defaults_have_no_setting', assertWrapNextThrowsWhenDefaultsHaveNoSetting);

async function assertWrapNextWritesTheInputLineWhenDebugIsOn() {
    // The dispatcher defaults turn debug logging on.
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' } });
    // Wrap a next function with an input.
    await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    // One line goes to the debug file of the session, and the line holds the input.
    expect(processCalls).toHaveLength(1);
    expect(processCalls[0]!.command.at(-1)).toEqual('/work/p/.claude_hooks/debug/sess-9.jsonl');
    const line = JSON.parse(processCalls[0]!.stdin);
    expect(line).toEqual({ time: '2026-01-02T03:04:05.000Z', source: 'demo-plugin', hook: 'myHook', event: 'session.start', kind: 'hook.input', input: { a: 1 } });
}

test('test_wrapNextForDebugLog_writes_the_input_line_when_debug_is_on', assertWrapNextWritesTheInputLineWhenDebugIsOn);

async function assertWrapNextFinishWritesPassedValuesAndReturnedValue() {
    // The dispatcher defaults turn debug logging on.
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' } });
    // Wrap a next function, call the wrapped function once, then finish.
    const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    const nextResult = await debugLog.next('passed value' as never);
    await debugLog.finish('returned value');
    // The wrapped function still returns the real result.
    expect(nextResult).toEqual('passed value');
    // The second line holds the passed value and the returned value.
    const line = JSON.parse(processCalls[1]!.stdin);
    expect(line.kind).toEqual('hook.output');
    expect(line.passedToNext).toEqual(['passed value']);
    expect(line.returned).toEqual('returned value');
}

test('test_wrapNextForDebugLog_finish_writes_passed_values_and_returned_value', assertWrapNextFinishWritesPassedValuesAndReturnedValue);

async function assertWrapNextThrowsWhenTheDebugWriteFails() {
    // The defaults turn debug logging on, and the process call fails.
    const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' };
    const { engine } = createFakeEngine({ files, exitCode: 1 });
    // Wrapping a next function throws, and the error holds the process error text.
    const wrapped = wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
    await expect(wrapped).rejects.toThrow('process failed');
}

test('test_wrapNextForDebugLog_throws_when_the_debug_write_fails', assertWrapNextThrowsWhenTheDebugWriteFails);
