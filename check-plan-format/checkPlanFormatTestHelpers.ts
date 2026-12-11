// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";

function getHookFile() {
    return `${import.meta.dirname}/checkPlanFormat.ts`;
}

export function getValidPlan() {
    return { title: "A plan", sections: [{ id: "step-1", intent: "Fix it.", how: "Edit a.ts." }] };
}

export function createPlansFolder(): string {
    const projectFolder = mkdtempSync(`${tmpdir()}/planFormat-`);
    mkdirSync(`${projectFolder}/plans`);
    return `${projectFolder}/plans`;
}

export function executeHook(toolName: string, toolInput: Record<string, string>) {
    const input = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: toolName, tool_input: toolInput });
    const hook = spawnSync("bun", [getHookFile()], { input, encoding: "utf8" });
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

export function writePlanJson(plansFolder: string, plan: unknown) {
    return executeHook("Write", { file_path: `${plansFolder}/a.plan.json`, content: JSON.stringify(plan) });
}
