// test-helpers
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

function getHookFile() {
    return `${import.meta.dirname}/blockWorktreeAdd.ts`;
}

export function getSetupScript() {
    return resolve(import.meta.dirname, "../worktreeSetup/newWorktree.sh");
}

export function getHookCwd() {
    return "/work/myRepo";
}

export function executeHook(command: string) {
    const input = JSON.stringify({ cwd: getHookCwd(), tool_input: { command, description: "make a worktree" } });
    const hook = spawnSync("bun", [getHookFile()], { input, encoding: "utf8" });
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}
