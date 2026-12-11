#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook } from "./checkTaskListIdTestHelpers.ts";

test("id unset: prints a systemMessage naming the variable", () => {
    const result = executeHook(undefined);
    const output = JSON.parse(result.stdout);
    assert.ok(output.systemMessage.includes("CLAUDE_CODE_TASK_LIST_ID"));
});

test("bad ids: print a systemMessage naming the variable", () => {
    const badIds = ["x", "ab", "my project", "a/b/c", "../tasks", ".hidden", "..", "my\tproject", " "];
    for (const badId of badIds) {
        const result = executeHook(badId);
        const output = JSON.parse(result.stdout);
        assert.ok(output.systemMessage.includes("CLAUDE_CODE_TASK_LIST_ID"), `bad id ${JSON.stringify(badId)}`);
    }
});

test("good ids: print nothing", () => {
    const goodIds = ["my-project", "abc", "proj_1.2", "3b1f2c9e-6a4d-4f7e-9d0a-1c2b3d4e5f60"];
    for (const goodId of goodIds) {
        assert.equal(executeHook(goodId).stdout, "", `good id ${JSON.stringify(goodId)}`);
    }
});
