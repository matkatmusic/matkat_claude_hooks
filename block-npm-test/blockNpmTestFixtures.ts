// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";

export function getHookSettings() {
    return {
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR: "/tmp/tasktools-npm-test",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS: "3600",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS: "120000",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS: "604800000",
    };
}

export function getMonitorScriptPath(): string {
    return `${import.meta.dirname}/monitorTestRun.ts`;
}

// node --test sets these; if the hook inherits them, its nested node --test run skips the file.
export function getHookTestEnv(): NodeJS.ProcessEnv {
    const hookTestEnv = { ...process.env };
    delete hookTestEnv.NODE_TEST_CONTEXT;
    delete hookTestEnv.NODE_TEST_WORKER_ID;
    return hookTestEnv;
}

export function executeHook(project: string, command: string, env = getHookTestEnv()) {
    const input = JSON.stringify({ cwd: project, tool_input: { command }, settings: getHookSettings() });
    return spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env });
}

export function getMonitorLogPaths(hookStdout: string): string[] {
    const reason: string = JSON.parse(hookStdout).hookSpecificOutput.permissionDecisionReason;
    const logPaths: string[] = [];
    for (const match of reason.matchAll(/bun \S+monitorTestRun\.ts (\S+\.log)/g))
        logPaths.push(match[1]);
    return logPaths;
}

export function waitForLog(logPath: string): string {
    const monitor = spawnSync("bun", [getMonitorScriptPath(), logPath, "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    return monitor.stdout;
}
