// The on and off setting part of the wrapNextForDebugLog tests of logHookFailure.ts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { wrapNextForDebugLog } from "../anything-for-me/mod/hooks/logHookFailure.ts";
import { createFakeEngine, getDispatcherPath, getUnusedNext } from "../tmux-helper/mod/hooks/logHookFailureStubs.ts";

test("test_wrapNextForDebugLog_hands_back_next_and_writes_nothing_with_logging_off", async () => {
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":false}' } });
    const debugLog = await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    assert.equal(debugLog.next, getUnusedNext);
    await debugLog.next("passed value");
    await debugLog.finish("returned");
    assert.equal(processCalls.length, 0);
});

test("test_wrapNextForDebugLog_user_file_turns_logging_off", async () => {
    const files = { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}', [getDispatcherPath("user-dispatch.json")]: '{"debugLoggingEnabled":false}' };
    const { engine, processCalls } = createFakeEngine({ files });
    const debugLog = await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    assert.equal(debugLog.next, getUnusedNext);
    assert.equal(processCalls.length, 0);
});

test("test_wrapNextForDebugLog_user_file_turns_logging_on", async () => {
    const files = { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":false}', [getDispatcherPath("user-dispatch.json")]: '{"debugLoggingEnabled":true}' };
    const { engine, processCalls } = createFakeEngine({ files });
    await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    assert.equal(processCalls.length, 1);
});

test("test_wrapNextForDebugLog_uses_the_default_for_a_user_file_with_no_setting", async () => {
    const files = { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}', [getDispatcherPath("user-dispatch.json")]: "{}" };
    const { engine, processCalls } = createFakeEngine({ files });
    await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    assert.equal(processCalls.length, 1);
});

test("test_wrapNextForDebugLog_throws_for_a_default_file_with_no_setting", async () => {
    const { engine } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: "{}" } });
    const wrapped = wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    await assert.rejects(wrapped, { message: "dispatch.json has no debugLoggingEnabled" });
});
