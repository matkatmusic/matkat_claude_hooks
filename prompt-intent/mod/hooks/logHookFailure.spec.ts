// No test, because the function starts tmux, claude, a network call or a live model:
// - getModelReplyWithDebugLog
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { EngineInterface, HookFailure } from 'claude-code';
import { logAndRethrowHookFailure, logHookFailure, wrapNextForDebugLog } from './logHookFailure';

interface DebugLine {
    time: string;
    source: string;
    hook: string;
    event: string;
    kind: string;
    input?: unknown;
    passedToNext?: unknown[];
    returned?: unknown;
}

function getDispatchPath(): string {
    return '/p/../../dispatcher/dispatch.json';
}

function getUserDispatchPath(): string {
    return '/p/../../dispatcher/user-dispatch.json';
}

function getLogPath(hookName: string): string {
    return `/w/.claude_hooks/logs/2026-11-05/${hookName}.log`;
}

function createFailure(kind: 'throw' | 'timeout', message: string | undefined): HookFailure {
    return { kind, message, budget: 0 };
}

function createDebugFiles(isEnabled: boolean): Record<string, string> {
    return { [getDispatchPath()]: `{ "debugLoggingEnabled": ${isEnabled} }` };
}

function createFakeFileSystem(files: Record<string, string>) {
    async function existsFile(path: string) {
        return path in files;
    }
    async function readFile(path: string) {
        return files[path];
    }
    async function writeFile(path: string, text: string) {
        files[path] = text;
    }
    return { exists: existsFile, read: readFile, write: writeFile };
}

function createLineRecorder(lines: DebugLine[], exitCode: number) {
    async function recordLine(_argv: string[], init: { stdin: string }) {
        lines.push(JSON.parse(init.stdin));
        return { exitCode, stdout: '', stderr: '' };
    }
    return recordLine;
}

function createFakeEngine(files: Record<string, string>, lines: DebugLine[], runExitCode = 0): EngineInterface {
    const fakeEngine = {
        plugin: { name: 'fake-mod', root: '/p' },
        fs: createFakeFileSystem(files),
        session: { root: async () => '/w', id: async () => 's1' },
        clock: { now: async () => Date.UTC(2026, 10, 5, 12, 0, 0) },
        process: { run: createLineRecorder(lines, runExitCode) },
    };
    return fakeEngine as unknown as EngineInterface;
}

async function getSeenEvent(e: object): Promise<object> {
    return { ...e, seen: true };
}

async function assertLogLineIsWrittenToTheDatedHookLog() {
    // Log a throw failure with the message boom.
    const files: Record<string, string> = {};
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The dated log of the hook holds one line with time, session, event, kind and message.
    expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
}

async function assertTimeoutKindIsWritten() {
    // Log a timeout failure.
    const files: Record<string, string> = {};
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('timeout', 'slow'));
    // The log line shows the timeout kind.
    expect(files[getLogPath('hookA')]).toContain('timeout: slow');
}

async function assertNewlinesInTheMessageBecomeSpaces() {
    // Log a failure with a message of two lines.
    const files: Record<string, string> = {};
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'first\nsecond'));
    // The log holds one line, with a space between the two parts.
    expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: first second\n');
}

async function assertMissingMessageWritesAnEmptyMessage() {
    // Log a failure that has no message.
    const files: Record<string, string> = {};
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('timeout', undefined));
    // The log line ends after the kind and a space.
    expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit timeout: \n');
}

async function assertLogLineIsAppendedToAnOldLog() {
    // Start with a log that already holds one line.
    const files: Record<string, string> = { [getLogPath('hookA')]: 'old line\n' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The old line stays first and the new line follows it.
    expect(files[getLogPath('hookA')]).toBe('old line\n2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
}

async function assertIgnoreFileIsMadeWhenGitFolderExists() {
    // Start with a git folder and no ignore file.
    const files: Record<string, string> = { '/w/.git': '' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The ignore file holds only the log folder line.
    expect(files['/w/.gitignore']).toBe('.claude_hooks/\n');
}

async function assertNoIgnoreFileWithoutGitFolder() {
    // Start with no git folder.
    const files: Record<string, string> = {};
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // No ignore file is made.
    expect('/w/.gitignore' in files).toBe(false);
}

async function assertIgnoreLineGetsItsOwnLineAfterTextWithoutNewline() {
    // Start with a git folder and an ignore file that does not end with a newline.
    const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'node_modules' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The log folder line sits on its own line.
    expect(files['/w/.gitignore']).toBe('node_modules\n.claude_hooks/\n');
}

async function assertIgnoreLineIsAddedAfterTextWithNewline() {
    // Start with a git folder and an ignore file that ends with a newline.
    const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'node_modules\n' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The log folder line follows with no empty line between.
    expect(files['/w/.gitignore']).toBe('node_modules\n.claude_hooks/\n');
}

async function assertEmptyIgnoreFileGetsOnlyTheIgnoreLine() {
    // Start with a git folder and an empty ignore file.
    const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': '' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The ignore file holds only the log folder line.
    expect(files['/w/.gitignore']).toBe('.claude_hooks/\n');
}

async function assertIgnoreLineIsNotAddedTwice() {
    // Start with a git folder and an ignore file that already holds the log folder line.
    const files: Record<string, string> = { '/w/.git': '', '/w/.gitignore': 'a\n.claude_hooks/\nb\n' };
    // Log a failure.
    await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
    // The ignore file does not change.
    expect(files['/w/.gitignore']).toBe('a\n.claude_hooks/\nb\n');
}

async function assertRethrowThrowsTheFailureMessage() {
    // Rethrow a failure with the message boom.
    const $ = createFakeEngine({}, []);
    const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('throw', 'boom'), event: 'prompt.submit' });
    // The call rejects with the same message.
    await expect(rethrown).rejects.toThrow('boom');
}

async function assertRethrowWritesTheLogBeforeThrowing() {
    // Rethrow a failure.
    const files: Record<string, string> = {};
    const $ = createFakeEngine(files, []);
    const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('throw', 'boom'), event: 'prompt.submit' });
    await expect(rethrown).rejects.toThrow();
    // The log of the plugin holds the failure.
    expect(files[getLogPath('fake-mod')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
}

async function assertRethrowWithNoMessageNamesThePlugin() {
    // Rethrow a failure that has no message.
    const $ = createFakeEngine({}, []);
    const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('timeout', undefined), event: 'prompt.submit' });
    // The thrown error still names the plugin.
    await expect(rethrown).rejects.toThrow('fake-mod');
}

async function assertDebugOffHandsBackTheOriginalNext() {
    // Turn debug logging off and wrap a next function.
    const $ = createFakeEngine(createDebugFiles(false), []);
    const wrapped = await wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // The wrapped next is the original function.
    expect(wrapped.next).toBe(getSeenEvent);
}

async function assertDebugOffLogsNothing() {
    // Turn debug logging off, wrap a next function, call it, and finish.
    const lines: DebugLine[] = [];
    const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(false), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    await wrapped.next({ text: 'hi' });
    await wrapped.finish('done');
    // No line is written.
    expect(lines).toHaveLength(0);
}

async function assertDebugOnWritesOneInputLineAtOnce() {
    // Turn debug logging on and wrap a next function.
    const lines: DebugLine[] = [];
    await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // One input line is written with the input.
    expect(lines).toHaveLength(1);
    const inputLine = lines[0];
    if (inputLine === undefined)
        throw new Error('no input line was written');
    expect(inputLine.kind).toBe('hook.input');
    expect(inputLine.input).toEqual({ text: 'hi' });
}

async function assertDebugLineNamesTheHookEventAndSource() {
    // Turn debug logging on and wrap a next function.
    const lines: DebugLine[] = [];
    await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // The line names the hook, the event, the plugin and the time.
    const inputLine = lines[0];
    if (inputLine === undefined)
        throw new Error('no input line was written');
    expect(inputLine.hook).toBe('hookA');
    expect(inputLine.event).toBe('prompt.submit');
    expect(inputLine.source).toBe('fake-mod');
    expect(inputLine.time).toBe('2026-11-05T12:00:00.000Z');
}

async function assertFinishWritesTheReturnedValue() {
    // Turn debug logging on, wrap a next function, and finish with a returned value.
    const lines: DebugLine[] = [];
    const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    await wrapped.finish({ done: true });
    // The second line is an output line with the returned value.
    const outputLine = lines[1];
    if (outputLine === undefined)
        throw new Error('no output line was written');
    expect(outputLine.kind).toBe('hook.output');
    expect(outputLine.returned).toEqual({ done: true });
}

async function assertFinishWritesEveryCallPassedToNext() {
    // Turn debug logging on, wrap a next function, and call it twice.
    const lines: DebugLine[] = [];
    const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    await wrapped.next({ text: 'one' });
    await wrapped.next({ text: 'two' });
    await wrapped.finish('done');
    // The output line lists both calls in order.
    const outputLine = lines[1];
    if (outputLine === undefined)
        throw new Error('no output line was written');
    expect(outputLine.passedToNext).toEqual([{ text: 'one' }, { text: 'two' }]);
}

async function assertFinishWritesAnEmptyListWhenNextIsNeverCalled() {
    // Turn debug logging on, wrap a next function, and finish with no call.
    const lines: DebugLine[] = [];
    const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    await wrapped.finish('done');
    // The output line holds an empty list.
    const outputLine = lines[1];
    if (outputLine === undefined)
        throw new Error('no output line was written');
    expect(outputLine.passedToNext).toEqual([]);
}

async function assertWrappedNextStillReturnsTheValueOfTheOriginal() {
    // Turn debug logging on and wrap a next function.
    const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), []), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // Call the wrapped next.
    const returned = await wrapped.next({ text: 'one' });
    // The value is the one the original makes.
    expect(returned).toEqual({ text: 'one', seen: true });
}

async function assertUserSettingTurnsLoggingOnOverTheDefault() {
    // Set the default to off and the user file to on.
    const files = createDebugFiles(false);
    files[getUserDispatchPath()] = '{ "debugLoggingEnabled": true }';
    const lines: DebugLine[] = [];
    // Wrap a next function.
    await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // The input line is written.
    expect(lines).toHaveLength(1);
}

async function assertUserSettingTurnsLoggingOffOverTheDefault() {
    // Set the default to on and the user file to off.
    const files = createDebugFiles(true);
    files[getUserDispatchPath()] = '{ "debugLoggingEnabled": false }';
    const lines: DebugLine[] = [];
    // Wrap a next function.
    await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // No line is written.
    expect(lines).toHaveLength(0);
}

async function assertUserFileWithoutTheKeyFallsBackToTheDefault() {
    // Set the default to on and a user file with no debug key.
    const files = createDebugFiles(true);
    files[getUserDispatchPath()] = '{}';
    const lines: DebugLine[] = [];
    // Wrap a next function.
    await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
    // The default turns logging on.
    expect(lines).toHaveLength(1);
}

async function assertMissingDefaultKeyThrows() {
    // Use a default file with no debug key and no user file.
    const $ = createFakeEngine({ [getDispatchPath()]: '{}' }, []);
    // Wrapping a next function throws and names the key.
    await expect(wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent)).rejects.toThrow('debugLoggingEnabled');
}

async function assertFailedLineWriteThrows() {
    // Turn debug logging on with a line writer that exits with code 1.
    const $ = createFakeEngine(createDebugFiles(true), [], 1);
    // Wrapping a next function throws because the input line cannot be written.
    await expect(wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent)).rejects.toThrow();
}

test('test_log_line_is_written_to_the_dated_hook_log', assertLogLineIsWrittenToTheDatedHookLog);
test('test_timeout_kind_is_written', assertTimeoutKindIsWritten);
test('test_newlines_in_the_message_become_spaces', assertNewlinesInTheMessageBecomeSpaces);
test('test_missing_message_writes_an_empty_message', assertMissingMessageWritesAnEmptyMessage);
test('test_log_line_is_appended_to_an_old_log', assertLogLineIsAppendedToAnOldLog);
test('test_ignore_file_is_made_when_git_folder_exists', assertIgnoreFileIsMadeWhenGitFolderExists);
test('test_no_ignore_file_without_git_folder', assertNoIgnoreFileWithoutGitFolder);
test('test_ignore_line_gets_its_own_line_after_text_without_newline', assertIgnoreLineGetsItsOwnLineAfterTextWithoutNewline);
test('test_ignore_line_is_added_after_text_with_newline', assertIgnoreLineIsAddedAfterTextWithNewline);
test('test_empty_ignore_file_gets_only_the_ignore_line', assertEmptyIgnoreFileGetsOnlyTheIgnoreLine);
test('test_ignore_line_is_not_added_twice', assertIgnoreLineIsNotAddedTwice);
test('test_rethrow_throws_the_failure_message', assertRethrowThrowsTheFailureMessage);
test('test_rethrow_writes_the_log_before_throwing', assertRethrowWritesTheLogBeforeThrowing);
test('test_rethrow_with_no_message_names_the_plugin', assertRethrowWithNoMessageNamesThePlugin);
test('test_debug_off_hands_back_the_original_next', assertDebugOffHandsBackTheOriginalNext);
test('test_debug_off_logs_nothing', assertDebugOffLogsNothing);
test('test_debug_on_writes_one_input_line_at_once', assertDebugOnWritesOneInputLineAtOnce);
test('test_debug_line_names_the_hook_event_and_source', assertDebugLineNamesTheHookEventAndSource);
test('test_finish_writes_the_returned_value', assertFinishWritesTheReturnedValue);
test('test_finish_writes_every_call_passed_to_next', assertFinishWritesEveryCallPassedToNext);
test('test_finish_writes_an_empty_list_when_next_is_never_called', assertFinishWritesAnEmptyListWhenNextIsNeverCalled);
test('test_wrapped_next_still_returns_the_value_of_the_original', assertWrappedNextStillReturnsTheValueOfTheOriginal);
test('test_user_setting_turns_logging_on_over_the_default', assertUserSettingTurnsLoggingOnOverTheDefault);
test('test_user_setting_turns_logging_off_over_the_default', assertUserSettingTurnsLoggingOffOverTheDefault);
test('test_user_file_without_the_key_falls_back_to_the_default', assertUserFileWithoutTheKeyFallsBackToTheDefault);
test('test_missing_default_key_throws', assertMissingDefaultKeyThrows);
test('test_failed_line_write_throws', assertFailedLineWriteThrows);
