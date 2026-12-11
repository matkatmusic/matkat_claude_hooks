// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { wrapNextForDebugLog } from "./logHookFailure";
// import { createFakeEngine, getDispatchPath, getUserDispatchPath } from "./logHookFailureStubs";
//
// async function getEchoedValue(e: { value: number }) {
//     return { echo: e.value };
// }
//
// async function assertWrapNextForDebugLogReturnsSameNextWhenLoggingIsOff() {
//     // Create a chat where dispatch.json turns debug logging off.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
//     // Wrap the next function.
//     const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that the same function comes back and no line was appended.
//     expect(wrapped.next).toBe(getEchoedValue);
//     expect(processRuns).toHaveLength(0);
// }
// test("test_wrapNextForDebugLog_returns_same_next_when_logging_is_off", assertWrapNextForDebugLogReturnsSameNextWhenLoggingIsOff);
//
// async function assertWrapNextForDebugLogFinishDoesNothingWhenLoggingIsOff() {
//     // Create a chat where dispatch.json turns debug logging off.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
//     // Wrap the next function and finish.
//     const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     await wrapped.finish("returned");
//     // Check that no line was appended.
//     expect(processRuns).toHaveLength(0);
// }
// test("test_wrapNextForDebugLog_finish_does_nothing_when_logging_is_off", assertWrapNextForDebugLogFinishDoesNothingWhenLoggingIsOff);
//
// async function assertWrapNextForDebugLogAppendsInputLineWhenLoggingIsOn() {
//     // Create a chat where dispatch.json turns debug logging on.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
//     // Wrap the next function.
//     await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that one line went to the debug file of the session.
//     expect(processRuns).toHaveLength(1);
//     expect(processRuns[0]?.argv.at(-1)).toBe("/work/p/.claude_hooks/debug/sess-9.jsonl");
//     // Check that the line holds the hook input.
//     const line = JSON.parse(processRuns[0]?.stdin ?? "");
//     expect(line).toEqual({ time: "2026-01-02T03:04:05.000Z", source: "ask-dont-dump", hook: "my-hook", event: "turn.complete", kind: "hook.input", input: { value: 1 } });
// }
// test("test_wrapNextForDebugLog_appends_input_line_when_logging_is_on", assertWrapNextForDebugLogAppendsInputLineWhenLoggingIsOn);
//
// async function assertWrapNextForDebugLogWrappedNextForwardsCallAndResult() {
//     // Create a chat where debug logging is on.
//     const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
//     // Wrap the next function and call the wrapped one.
//     const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     const result = await wrapped.next({ value: 7 });
//     // Check that the result is the result of the original function.
//     expect(result).toEqual({ echo: 7 });
// }
// test("test_wrapNextForDebugLog_wrapped_next_forwards_call_and_result", assertWrapNextForDebugLogWrappedNextForwardsCallAndResult);
//
// async function assertWrapNextForDebugLogFinishAppendsOutputLineWithCallsAndReturn() {
//     // Create a chat where debug logging is on.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
//     // Wrap the next function, call the wrapped one twice, and finish.
//     const wrapped = await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     await wrapped.next({ value: 7 });
//     await wrapped.next({ value: 8 });
//     await wrapped.finish("returned");
//     // Check that the last line holds both calls and the returned value.
//     const line = JSON.parse(processRuns[1]?.stdin ?? "");
//     expect(line.kind).toBe("hook.output");
//     expect(line.passedToNext).toEqual([{ value: 7 }, { value: 8 }]);
//     expect(line.returned).toBe("returned");
// }
// test("test_wrapNextForDebugLog_finish_appends_output_line_with_calls_and_return", assertWrapNextForDebugLogFinishAppendsOutputLineWithCallsAndReturn);
//
// async function assertWrapNextForDebugLogUserFileTurnsLoggingOnOverDefaultOff() {
//     // Create a chat where the user file turns logging on and dispatch.json turns it off.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: '{ "debugLoggingEnabled": true }', [getDispatchPath()]: '{ "debugLoggingEnabled": false }' });
//     // Wrap the next function.
//     await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that a line was appended.
//     expect(processRuns).toHaveLength(1);
// }
// test("test_wrapNextForDebugLog_user_file_turns_logging_on_over_default_off", assertWrapNextForDebugLogUserFileTurnsLoggingOnOverDefaultOff);
//
// async function assertWrapNextForDebugLogUserFileTurnsLoggingOffOverDefaultOn() {
//     // Create a chat where the user file turns logging off and dispatch.json turns it on.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: '{ "debugLoggingEnabled": false }', [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
//     // Wrap the next function.
//     await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that no line was appended.
//     expect(processRuns).toHaveLength(0);
// }
// test("test_wrapNextForDebugLog_user_file_turns_logging_off_over_default_on", assertWrapNextForDebugLogUserFileTurnsLoggingOffOverDefaultOn);
//
// async function assertWrapNextForDebugLogUserFileWithoutSettingUsesDefault() {
//     // Create a chat where the user file has no setting and dispatch.json turns logging on.
//     const { fakeEngine, processRuns } = createFakeEngine({ [getUserDispatchPath()]: "{}", [getDispatchPath()]: '{ "debugLoggingEnabled": true }' });
//     // Wrap the next function.
//     await wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that a line was appended.
//     expect(processRuns).toHaveLength(1);
// }
// test("test_wrapNextForDebugLog_user_file_without_setting_uses_default", assertWrapNextForDebugLogUserFileWithoutSettingUsesDefault);
//
// async function assertWrapNextForDebugLogThrowsWhenDispatchHasNoSetting() {
//     // Create a chat where dispatch.json has no debug setting and there is no user file.
//     const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: "{}" });
//     // Wrap the next function.
//     const wrapping = wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that it throws.
//     await expect(wrapping).rejects.toThrow("dispatch.json has no debugLoggingEnabled");
// }
// test("test_wrapNextForDebugLog_throws_when_dispatch_has_no_setting", assertWrapNextForDebugLogThrowsWhenDispatchHasNoSetting);
//
// async function assertWrapNextForDebugLogThrowsWhenAppendFails() {
//     // Create a chat where debug logging is on and the append command fails.
//     const { fakeEngine } = createFakeEngine({ [getDispatchPath()]: '{ "debugLoggingEnabled": true }' }, 1);
//     // Wrap the next function.
//     const wrapping = wrapNextForDebugLog(fakeEngine, "my-hook", "turn.complete", { value: 1 }, getEchoedValue);
//     // Check that it throws and names the error text of the command.
//     await expect(wrapping).rejects.toThrow("disk full");
// }
// test("test_wrapNextForDebugLog_throws_when_append_fails", assertWrapNextForDebugLogThrowsWhenAppendFails);
//
