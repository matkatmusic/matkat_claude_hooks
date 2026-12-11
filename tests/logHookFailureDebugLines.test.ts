// The written lines part of the wrapNextForDebugLog tests of logHookFailure.ts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { wrapNextForDebugLog } from "../anything-for-me/mod/hooks/logHookFailure.ts";
import { createFakeEngine, getDispatcherPath, getUnusedNext } from "../tmux-helper/mod/hooks/logHookFailureStubs.ts";

test("test_wrapNextForDebugLog_writes_one_input_line_at_once", async () => {
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}' } });
    await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    assert.equal(processCalls.length, 1);
    assert.equal(processCalls[0]!.command.at(-1), "/work/p/.claude_hooks/debug/sess-9.jsonl");
    assert.deepEqual(JSON.parse(processCalls[0]!.stdin), { time: "2026-01-02T03:04:05.000Z", source: "demo-plugin", hook: "myHook", event: "session.start", kind: "hook.input", input: { a: 1 } });
});

test("test_wrapNextForDebugLog_wrapped_next_passes_the_call_and_the_result", async () => {
    const { engine } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}' } });
    async function getEchoOfValue(e: { value: number }): Promise<{ echo: number }> {
        return { echo: e.value };
    }
    const debugLog = await wrapNextForDebugLog(engine, "myHook", "session.start", { value: 1 }, getEchoOfValue);
    assert.deepEqual(await debugLog.next({ value: 7 }), { echo: 7 });
});

test("test_wrapNextForDebugLog_finish_writes_each_passed_value_and_the_returned_value", async () => {
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}' } });
    const debugLog = await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    await debugLog.next("first value");
    await debugLog.next("second value");
    await debugLog.finish("returned value");
    const line = JSON.parse(processCalls[1]!.stdin);
    assert.equal(line.kind, "hook.output");
    assert.deepEqual(line.passedToNext, ["first value", "second value"]);
    assert.equal(line.returned, "returned value");
});

test("test_wrapNextForDebugLog_finish_writes_an_empty_list_with_no_next_call", async () => {
    const { engine, processCalls } = createFakeEngine({ files: { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}' } });
    const debugLog = await wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    await debugLog.finish("returned value");
    assert.deepEqual(JSON.parse(processCalls[1]!.stdin).passedToNext, []);
});

test("test_wrapNextForDebugLog_throws_for_a_failed_line_write", async () => {
    const files = { [getDispatcherPath("dispatch.json")]: '{"debugLoggingEnabled":true}' };
    const { engine } = createFakeEngine({ files, exitCode: 1 });
    const wrapped = wrapNextForDebugLog(engine, "myHook", "session.start", { a: 1 }, getUnusedNext);
    await assert.rejects(wrapped, /process failed/);
});
