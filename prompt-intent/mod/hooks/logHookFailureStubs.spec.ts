// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createDebugFiles, createFakeEngine, getDispatchPath, getSeenEvent, type DebugLine } from './logHookFailureStubs';
//
// async function assertFakeEngineRecordsTheRunInput() {
//     // Run a process on the fake engine with one JSON line.
//     const lines: DebugLine[] = [];
//     const result = await createFakeEngine({}, lines, 1).process.run(['writer'], { stdin: '{"kind":"hook.input"}' });
//     // The line is recorded and the exit code is the one given.
//     expect(lines.length).toBe(1);
//     expect(result.exitCode).toBe(1);
// }
//
// function assertDebugFilesHoldTheDefaultSetting() {
//     // Make the debug files with logging on.
//     const files = createDebugFiles(true);
//     // The default dispatch file turns logging on.
//     expect(files[getDispatchPath()]).toBe('{ "debugLoggingEnabled": true }');
// }
//
// async function assertSeenEventIsMarked() {
//     // The returned event keeps its fields and gains the mark.
//     expect(await getSeenEvent({ text: 'hi' })).toEqual({ text: 'hi', seen: true });
// }
//
// test('test_fake_engine_records_the_run_input', assertFakeEngineRecordsTheRunInput);
// test('test_debug_files_hold_the_default_setting', assertDebugFilesHoldTheDefaultSetting);
// test('test_seen_event_is_marked', assertSeenEventIsMarked);
