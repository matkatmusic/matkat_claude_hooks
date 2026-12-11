// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync, SpawnSyncReturns } from "node:child_process";

function getScriptPath(): string {
    return `${import.meta.dirname}/checkTaskListId.ts`;
}

export function executeHook(taskListId: string | undefined): SpawnSyncReturns<string> {
    const env = { ...process.env };
    delete env.CLAUDE_CODE_TASK_LIST_ID;
    if (taskListId !== undefined)
        env.CLAUDE_CODE_TASK_LIST_ID = taskListId;
    const result = spawnSync("bun", [getScriptPath()], { encoding: "utf8", env });
    assert.equal(result.status, 0, result.stderr);
    return result;
}
