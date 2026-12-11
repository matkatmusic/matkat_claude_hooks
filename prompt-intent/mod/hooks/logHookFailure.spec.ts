// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // No test, because the function starts tmux, claude, a network call or a live model: - getModelReplyWithDebugLog
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { logAndRethrowHookFailure, logHookFailure } from './logHookFailure';
// import { createFailure, createFakeEngine, getLogPath } from './logHookFailureStubs';
//
// async function assertLogLineIsWrittenToTheDatedHookLog() {
//     // Log a throw failure with the message boom.
//     const files: Record<string, string> = {};
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The dated log of the hook holds one line with time, session, event, kind and message.
//     expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
// }
//
// async function assertTimeoutKindIsWritten() {
//     // Log a timeout failure.
//     const files: Record<string, string> = {};
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('timeout', 'slow'));
//     // The log line shows the timeout kind.
//     expect(files[getLogPath('hookA')]).toContain('timeout: slow');
// }
//
// async function assertNewlinesInTheMessageBecomeSpaces() {
//     // Log a failure with a message of two lines.
//     const files: Record<string, string> = {};
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'first\nsecond'));
//     // The log holds one line, with a space between the two parts.
//     expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: first second\n');
// }
//
// async function assertMissingMessageWritesAnEmptyMessage() {
//     // Log a failure that has no message.
//     const files: Record<string, string> = {};
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('timeout', undefined));
//     // The log line ends after the kind and a space.
//     expect(files[getLogPath('hookA')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit timeout: \n');
// }
//
// async function assertLogLineIsAppendedToAnOldLog() {
//     // Start with a log that already holds one line.
//     const files: Record<string, string> = { [getLogPath('hookA')]: 'old line\n' };
//     // Log a failure.
//     await logHookFailure(createFakeEngine(files, []), 'hookA', 'prompt.submit', createFailure('throw', 'boom'));
//     // The old line stays first and the new line follows it.
//     expect(files[getLogPath('hookA')]).toBe('old line\n2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
// }
//
// async function assertRethrowThrowsTheFailureMessage() {
//     // Rethrow a failure with the message boom.
//     const $ = createFakeEngine({}, []);
//     const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('throw', 'boom'), event: 'prompt.submit' });
//     // The call rejects with the same message.
//     await expect(rethrown).rejects.toThrow('boom');
// }
//
// async function assertRethrowWritesTheLogBeforeThrowing() {
//     // Rethrow a failure.
//     const files: Record<string, string> = {};
//     const $ = createFakeEngine(files, []);
//     const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('throw', 'boom'), event: 'prompt.submit' });
//     await expect(rethrown).rejects.toThrow();
//     // The log of the plugin holds the failure.
//     expect(files[getLogPath('fake-mod')]).toBe('2026-11-05T12:00:00.000Z session=s1 event=prompt.submit throw: boom\n');
// }
//
// async function assertRethrowWithNoMessageNamesThePlugin() {
//     // Rethrow a failure that has no message.
//     const $ = createFakeEngine({}, []);
//     const rethrown = logAndRethrowHookFailure($, undefined, { error: createFailure('timeout', undefined), event: 'prompt.submit' });
//     // The thrown error still names the plugin.
//     await expect(rethrown).rejects.toThrow('fake-mod');
// }
//
// test('test_log_line_is_written_to_the_dated_hook_log', assertLogLineIsWrittenToTheDatedHookLog);
// test('test_timeout_kind_is_written', assertTimeoutKindIsWritten);
// test('test_newlines_in_the_message_become_spaces', assertNewlinesInTheMessageBecomeSpaces);
// test('test_missing_message_writes_an_empty_message', assertMissingMessageWritesAnEmptyMessage);
// test('test_log_line_is_appended_to_an_old_log', assertLogLineIsAppendedToAnOldLog);
// test('test_rethrow_throws_the_failure_message', assertRethrowThrowsTheFailureMessage);
// test('test_rethrow_writes_the_log_before_throwing', assertRethrowWritesTheLogBeforeThrowing);
// test('test_rethrow_with_no_message_names_the_plugin', assertRethrowWithNoMessageNamesThePlugin);
//
