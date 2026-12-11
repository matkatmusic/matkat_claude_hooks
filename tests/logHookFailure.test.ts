// One test set for all copies of logHookFailure.ts. modCopies.test.ts keeps the copies equal.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { logAndRethrowHookFailure, logHookFailure } from "../anything-for-me/mod/hooks/logHookFailure.ts";
import { createFakeEngine, getFailure } from "../tmux-helper/mod/hooks/logHookFailureStubs.ts";

test("test_logHookFailure_writes_only_one_line_to_the_dated_log_file", async () => {
    const { engine, files } = createFakeEngine();
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.deepEqual([...files], [["/work/p/.claude_hooks/logs/2026-01-02/myHook.log", "2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: bad\n"]]);
});

test("test_logHookFailure_appends_after_the_old_log_text", async () => {
    const logPath = "/work/p/.claude_hooks/logs/2026-01-02/myHook.log";
    const { engine, files } = createFakeEngine({ files: { [logPath]: "old line\n" } });
    await logHookFailure(engine, "myHook", "session.start", getFailure("bad"));
    assert.equal(files.get(logPath), "old line\n2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: bad\n");
});

test("test_logHookFailure_puts_a_message_of_two_lines_on_one_line", async () => {
    const { engine, files } = createFakeEngine();
    await logHookFailure(engine, "myHook", "session.start", getFailure("first\nsecond"));
    assert.equal(files.get("/work/p/.claude_hooks/logs/2026-01-02/myHook.log"), "2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: first second\n");
});

test("test_logHookFailure_writes_an_empty_message_for_a_failure_with_no_message", async () => {
    const { engine, files } = createFakeEngine();
    await logHookFailure(engine, "myHook", "session.start", getFailure(undefined));
    assert.equal(files.get("/work/p/.claude_hooks/logs/2026-01-02/myHook.log"), "2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: \n");
});

test("test_logHookFailure_writes_the_timeout_kind", async () => {
    const { engine, files } = createFakeEngine();
    await logHookFailure(engine, "myHook", "session.start", { ...getFailure("slow"), kind: "timeout" });
    assert.equal(files.get("/work/p/.claude_hooks/logs/2026-01-02/myHook.log"), "2026-01-02T03:04:05.000Z session=sess-9 event=session.start timeout: slow\n");
});

test("test_logAndRethrowHookFailure_logs_under_the_plugin_name_and_throws_the_message", async () => {
    const { engine, files } = createFakeEngine();
    const rethrown = logAndRethrowHookFailure(engine, undefined, { error: getFailure("bad"), event: "session.start" });
    await assert.rejects(rethrown, { message: "bad" });
    assert.equal(files.get("/work/p/.claude_hooks/logs/2026-01-02/demo-plugin.log"), "2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: bad\n");
});

test("test_logAndRethrowHookFailure_names_plugin_event_and_kind_for_a_failure_with_no_message", async () => {
    const { engine } = createFakeEngine();
    const thrown = logAndRethrowHookFailure(engine, undefined, { error: getFailure(undefined), event: "session.start" });
    await assert.rejects(thrown, { message: "demo-plugin session.start hook throw" });
    const timedOut = logAndRethrowHookFailure(engine, undefined, { error: { ...getFailure(undefined), kind: "timeout" }, event: "prompt.submit" });
    await assert.rejects(timedOut, { message: "demo-plugin prompt.submit hook timeout" });
});
