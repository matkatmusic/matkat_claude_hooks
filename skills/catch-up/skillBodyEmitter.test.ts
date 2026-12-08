#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSkillBody } from "./skillBodyEmitter.ts";

async function buildThrowsWhenTaskListIdIsUnset() {
    const saved = process.env.CLAUDE_CODE_TASK_LIST_ID;
    delete process.env.CLAUDE_CODE_TASK_LIST_ID;
    await assert.rejects(buildSkillBody(), /CLAUDE_CODE_TASK_LIST_ID is not set/);
    if (saved !== undefined)
        process.env.CLAUDE_CODE_TASK_LIST_ID = saved;
}

function main(): void {
    test("buildSkillBody throws when CLAUDE_CODE_TASK_LIST_ID is unset", buildThrowsWhenTaskListIdIsUnset);
}

if (import.meta.main) {
    main();
}
