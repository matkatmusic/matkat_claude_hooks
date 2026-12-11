// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { wrapNextForDebugLog } from './logHookFailure';
// import { createFakeEngine } from './logHookFailureStubs';
//
// function getDispatcherPath(fileName: string): string {
//     return `/plug/../../dispatcher/${fileName}`;
// }
//
// async function getUnusedNext(e: string): Promise<string> {
//     return e;
// }
//
// async function assertWrapNextReturnsTheSameNextWhenDebugIsOff() {
//     // The dispatcher defaults turn debug logging off.
//     const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":false}' } });
//     // Wrap a next function.
//     const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     // The same function comes back, and finishing writes nothing.
//     expect(debugLog.next).toBe(getUnusedNext);
//     await debugLog.finish('returned');
//     expect(processCalls).toHaveLength(0);
// }
//
// test('test_wrapNextForDebugLog_returns_the_same_next_when_debug_is_off', assertWrapNextReturnsTheSameNextWhenDebugIsOff);
//
// async function assertWrapNextUserFileOverridesTheDefault() {
//     // The defaults turn debug logging on, and the user file turns it off.
//     const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}', [getDispatcherPath('user-dispatch.json')]: '{"debugLoggingEnabled":false}' };
//     const { engine, processCalls } = createFakeEngine({ files });
//     // Wrap a next function.
//     const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     // Debug logging is off, so nothing is written.
//     expect(debugLog.next).toBe(getUnusedNext);
//     expect(processCalls).toHaveLength(0);
// }
//
// test('test_wrapNextForDebugLog_user_file_overrides_the_default', assertWrapNextUserFileOverridesTheDefault);
//
// async function assertWrapNextUserFileWithoutSettingUsesTheDefault() {
//     // The defaults turn debug logging on, and the user file has no debug setting.
//     const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}', [getDispatcherPath('user-dispatch.json')]: '{}' };
//     const { engine, processCalls } = createFakeEngine({ files });
//     // Wrap a next function.
//     await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     // Debug logging is on, so one line is written.
//     expect(processCalls).toHaveLength(1);
// }
//
// test('test_wrapNextForDebugLog_user_file_without_setting_uses_the_default', assertWrapNextUserFileWithoutSettingUsesTheDefault);
//
// async function assertWrapNextThrowsWhenDefaultsHaveNoSetting() {
//     // The defaults file has no debug setting and no user file exists.
//     const { engine } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{}' } });
//     // Wrapping a next function throws.
//     const wrapped = wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     await expect(wrapped).rejects.toThrow('debugLoggingEnabled');
// }
//
// test('test_wrapNextForDebugLog_throws_when_defaults_have_no_setting', assertWrapNextThrowsWhenDefaultsHaveNoSetting);
//
// async function assertWrapNextWritesTheInputLineWhenDebugIsOn() {
//     // The dispatcher defaults turn debug logging on.
//     const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' } });
//     // Wrap a next function with an input.
//     await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     // One line goes to the debug file of the session, and the line holds the input.
//     expect(processCalls).toHaveLength(1);
//     expect(processCalls[0]!.command.at(-1)).toEqual('/work/p/.claude_hooks/debug/sess-9.jsonl');
//     const line = JSON.parse(processCalls[0]!.stdin);
//     expect(line).toEqual({ time: '2026-01-02T03:04:05.000Z', source: 'demo-plugin', hook: 'myHook', event: 'session.start', kind: 'hook.input', input: { a: 1 } });
// }
//
// test('test_wrapNextForDebugLog_writes_the_input_line_when_debug_is_on', assertWrapNextWritesTheInputLineWhenDebugIsOn);
//
// async function assertWrapNextFinishWritesPassedValuesAndReturnedValue() {
//     // The dispatcher defaults turn debug logging on.
//     const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' } });
//     // Wrap a next function, call the wrapped function once, then finish.
//     const debugLog = await wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     const nextResult = await debugLog.next('passed value' as never);
//     await debugLog.finish('returned value');
//     // The wrapped function still returns the real result.
//     expect(nextResult).toEqual('passed value');
//     // The second line holds the passed value and the returned value.
//     const line = JSON.parse(processCalls[1]!.stdin);
//     expect(line.kind).toEqual('hook.output');
//     expect(line.passedToNext).toEqual(['passed value']);
//     expect(line.returned).toEqual('returned value');
// }
//
// test('test_wrapNextForDebugLog_finish_writes_passed_values_and_returned_value', assertWrapNextFinishWritesPassedValuesAndReturnedValue);
//
// async function assertWrapNextThrowsWhenTheDebugWriteFails() {
//     // The defaults turn debug logging on, and the process call fails.
//     const files = { [getDispatcherPath('dispatch.json')]: '{"debugLoggingEnabled":true}' };
//     const { engine } = createFakeEngine({ files, exitCode: 1 });
//     // Wrapping a next function throws, and the error holds the process error text.
//     const wrapped = wrapNextForDebugLog(engine, 'myHook', 'session.start', { a: 1 }, getUnusedNext);
//     await expect(wrapped).rejects.toThrow('process failed');
// }
//
// test('test_wrapNextForDebugLog_throws_when_the_debug_write_fails', assertWrapNextThrowsWhenTheDebugWriteFails);
//
