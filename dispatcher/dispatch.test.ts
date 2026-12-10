#!/usr/bin/env bun
// No test imports dispatch.ts, because it does work on import.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";

function executeDispatch(stdinText: string): SpawnSyncReturns<string> {
    const dispatchPath = `${import.meta.dirname}/dispatch.ts`;
    return spawnSync("bun", [dispatchPath], { input: stdinText, encoding: "utf8" });
}

function test_assert_an_event_with_no_hooks_exits_with_status_0(): void {
    const result = executeDispatch(JSON.stringify({ hook_event_name: "NoSuchEvent", cwd: "/tmp" }));
    assert.equal(result.status, 0);
}

function test_assert_an_event_with_no_hooks_prints_nothing(): void {
    const result = executeDispatch(JSON.stringify({ hook_event_name: "NoSuchEvent", cwd: "/tmp" }));
    assert.equal(result.stdout, "");
}

function test_assert_input_that_is_not_json_does_not_exit_with_status_0(): void {
    const result = executeDispatch("not json");
    assert.notEqual(result.status, 0);
}

function main(): void {
    test("an event with no hooks exits with status 0", test_assert_an_event_with_no_hooks_exits_with_status_0);
    test("an event with no hooks prints nothing", test_assert_an_event_with_no_hooks_prints_nothing);
    test("input that is not JSON does not exit with status 0", test_assert_input_that_is_not_json_does_not_exit_with_status_0);
}

if (import.meta.main) {
    main();
}
