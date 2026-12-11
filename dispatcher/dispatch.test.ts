#!/usr/bin/env bun
// No test imports dispatch.ts, because it does work on import.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeDispatch } from "./dispatchTestHelpers.ts";

test("an event with no hooks exits with status 0", () => {
    const result = executeDispatch(JSON.stringify({ hook_event_name: "NoSuchEvent", cwd: "/tmp" }));
    assert.equal(result.status, 0);
});

test("an event with no hooks prints nothing", () => {
    const result = executeDispatch(JSON.stringify({ hook_event_name: "NoSuchEvent", cwd: "/tmp" }));
    assert.equal(result.stdout, "");
});

test("input that is not JSON does not exit with status 0", () => {
    const result = executeDispatch("not json");
    assert.notEqual(result.status, 0);
});
