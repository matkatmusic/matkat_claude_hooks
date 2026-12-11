// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { wrapNextForDebugLog } from './logHookFailure';
// import { createDebugFiles, createFakeEngine, getDispatchPath, getSeenEvent, getUserDispatchPath, type DebugLine } from './logHookFailureStubs';
//
// async function assertUserSettingTurnsLoggingOnOverTheDefault() {
//     // Set the default to off and the user file to on.
//     const files = createDebugFiles(false);
//     files[getUserDispatchPath()] = '{ "debugLoggingEnabled": true }';
//     const lines: DebugLine[] = [];
//     // Wrap a next function.
//     await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // The input line is written.
//     expect(lines).toHaveLength(1);
// }
//
// async function assertUserSettingTurnsLoggingOffOverTheDefault() {
//     // Set the default to on and the user file to off.
//     const files = createDebugFiles(true);
//     files[getUserDispatchPath()] = '{ "debugLoggingEnabled": false }';
//     const lines: DebugLine[] = [];
//     // Wrap a next function.
//     await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // No line is written.
//     expect(lines).toHaveLength(0);
// }
//
// async function assertUserFileWithoutTheKeyFallsBackToTheDefault() {
//     // Set the default to on and a user file with no debug key.
//     const files = createDebugFiles(true);
//     files[getUserDispatchPath()] = '{}';
//     const lines: DebugLine[] = [];
//     // Wrap a next function.
//     await wrapNextForDebugLog(createFakeEngine(files, lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // The default turns logging on.
//     expect(lines).toHaveLength(1);
// }
//
// async function assertMissingDefaultKeyThrows() {
//     // Use a default file with no debug key and no user file.
//     const $ = createFakeEngine({ [getDispatchPath()]: '{}' }, []);
//     // Wrapping a next function throws and names the key.
//     await expect(wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent)).rejects.toThrow('debugLoggingEnabled');
// }
//
// async function assertFailedLineWriteThrows() {
//     // Turn debug logging on with a line writer that exits with code 1.
//     const $ = createFakeEngine(createDebugFiles(true), [], 1);
//     // Wrapping a next function throws because the input line cannot be written.
//     await expect(wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent)).rejects.toThrow();
// }
//
// test('test_user_setting_turns_logging_on_over_the_default', assertUserSettingTurnsLoggingOnOverTheDefault);
// test('test_user_setting_turns_logging_off_over_the_default', assertUserSettingTurnsLoggingOffOverTheDefault);
// test('test_user_file_without_the_key_falls_back_to_the_default', assertUserFileWithoutTheKeyFallsBackToTheDefault);
// test('test_missing_default_key_throws', assertMissingDefaultKeyThrows);
// test('test_failed_line_write_throws', assertFailedLineWriteThrows);
//
