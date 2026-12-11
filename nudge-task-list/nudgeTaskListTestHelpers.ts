// test-helpers
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

export function executeHook(input: object, taskListId = "test"): string {
    const result = spawnSync("bun", [new URL("./nudgeTaskList.ts", import.meta.url).pathname], {
        input: JSON.stringify(input),
        encoding: "utf8",
        env: { ...process.env, CLAUDE_CODE_TASK_LIST_ID: taskListId },
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}
