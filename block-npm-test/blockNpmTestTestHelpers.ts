// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { getMonitorScriptPath } from "./blockNpmTestFixtures.ts";

export function getCtxExecuteToolName(): string {
    return "mcp__plugin_context-mode_context-mode__ctx_execute";
}

export function executeMonitorFromHookOutput(hookStdout: string): { monitorStdout: string; logPath: string } {
    const reason: string = JSON.parse(hookStdout).hookSpecificOutput.permissionDecisionReason;
    const monitorCommand = reason.match(/bun \S+monitorTestRun\.ts (\S+\.log)/);
    assert.ok(monitorCommand, reason);
    const monitor = spawnSync("bun", [getMonitorScriptPath(), monitorCommand[1], "30"], { encoding: "utf8" });
    return { monitorStdout: monitor.stdout, logPath: monitorCommand[1] };
}
