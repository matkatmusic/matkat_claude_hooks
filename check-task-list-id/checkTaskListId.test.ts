#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

function getScriptPath() {
    return `${import.meta.dirname}/checkTaskListId.ts`;
}

function executeHook(taskListId: string | undefined) {
    const env = { ...process.env };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const result = spawnSync("bun", [getScriptPath()], { encoding: "utf8", env });
    assert.equal(result.status, 0, result.stderr);
    return result;
}

function getBadIds() {
    return ["x", "ab", "my project", "a/b/c", "../tasks", ".hidden", "..", "my\tproject", " "];
}

function getGoodIds() {
    return ["my-project", "abc", "proj_1.2", "3b1f2c9e-6a4d-4f7e-9d0a-1c2b3d4e5f60"];
}

function assertUnsetIdPrintsSystemMessageNamingVariable() {
    const result = executeHook(undefined);
    const output = JSON.parse(result.stdout);
    assert.ok(output.systemMessage.includes("CLAUDE_CODE_TASK_LIST_ID"));
}

function assertBadIdPrintsSystemMessageNamingVariable(badId: string) {
    const result = executeHook(badId);
    const output = JSON.parse(result.stdout);
    assert.ok(output.systemMessage.includes("CLAUDE_CODE_TASK_LIST_ID"));
}

function assertGoodIdPrintsNothing(goodId: string) {
    assert.equal(executeHook(goodId).stdout, "");
}

function main() {
    test("id unset: prints a systemMessage naming the variable", assertUnsetIdPrintsSystemMessageNamingVariable);
    for (const badId of getBadIds())
        test(`bad id ${JSON.stringify(badId)}: prints a systemMessage naming the variable`, assertBadIdPrintsSystemMessageNamingVariable.bind(undefined, badId));
    for (const goodId of getGoodIds())
        test(`good id ${JSON.stringify(goodId)}: prints nothing`, assertGoodIdPrintsNothing.bind(undefined, goodId));
}

if (import.meta.main) {
    main();
}

// weak test (4): same input and assert as the 'good id "my-project"' test
