// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { executeHook, getHookSettings, getHookTestEnv, getMonitorLogPaths, getMonitorScriptPath, waitForLog } from "./blockNpmTestFixtures.ts";

function createSlowTestProject(): string {
    const project = mkdtempSync(`${tmpdir()}/background-run-`);
    writeFileSync(`${project}/package.json`, "{}");
    writeFileSync(`${project}/slow.test.js`, 'require("node:test").test("slow", async () => { await new Promise((r) => setTimeout(r, 3000)); });');
    return project;
}

test("hook: returns immediately, and the one-file test run finishes in the background", test_assertOneFileRunFinishesInBackground);
function test_assertOneFileRunFinishesInBackground(): void {
    const project = createSlowTestProject();
    const input = JSON.stringify({ cwd: project, tool_input: { command: "node --test slow.test.js" }, settings: getHookSettings() });
    const start = Date.now();
    const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    assert.ok(Date.now() - start < 2500, "the hook does not wait for the 3 second test");
    const reason: string = JSON.parse(hook.stdout).hookSpecificOutput.permissionDecisionReason;
    const monitorCommand = reason.match(/bun \S+monitorTestRun\.ts (\S+\.log)/);
    assert.ok(monitorCommand, reason);
    const monitor = spawnSync("bun", [getMonitorScriptPath(), monitorCommand[1], "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    assert.match(monitor.stdout, /exit code: 0/);
    assert.match(readFileSync(monitorCommand[1], "utf8"), /pass 1/);
}

function createTwoTestProject(): string {
    const project = mkdtempSync(`${tmpdir()}/background-run-`);
    writeFileSync(`${project}/package.json`, "{}");
    writeFileSync(
        `${project}/two.test.js`,
        'const { test } = require("node:test"); test("keep", () => {}); test("skip", () => { throw new Error("should not run"); });',
    );
    return project;
}

test("hook: a --test-name-pattern flag scopes the background run to one test in the file", test_assertNamePatternScopesBackgroundRun);
function test_assertNamePatternScopesBackgroundRun(): void {
    const project = createTwoTestProject();
    const input = JSON.stringify({ cwd: project, tool_input: { command: "node --test --test-name-pattern=^keep$ two.test.js" }, settings: getHookSettings() });
    const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    const reason: string = JSON.parse(hook.stdout).hookSpecificOutput.permissionDecisionReason;
    const monitorCommand = reason.match(/bun \S+monitorTestRun\.ts (\S+\.log)/);
    assert.ok(monitorCommand, reason);
    const monitor = spawnSync("bun", [getMonitorScriptPath(), monitorCommand[1], "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    assert.match(monitor.stdout, /exit code: 0/);
    const log = readFileSync(monitorCommand[1], "utf8");
    assert.match(log, /pass 1/);
    assert.match(log, /ℹ tests 1/);
}

test("hook: a named test file runs with the runner Claude typed", test_executeTypedRunnerForNamedFile);
function test_executeTypedRunnerForNamedFile(): void {
    const project = mkdtempSync(`${tmpdir()}/typed-runner-`);
    writeFileSync(`${project}/package.json`, "{}");
    const binDir = mkdtempSync(`${tmpdir()}/fake-bin-`);
    writeFileSync(`${binDir}/jest`, '#!/bin/sh\necho "fake jest ran: $@"\n');
    chmodSync(`${binDir}/jest`, 0o755);
    const hook = executeHook(project, "jest math.test.ts", { ...getHookTestEnv(), PATH: `${binDir}:${process.env.PATH}` });
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    waitForLog(logPaths[0]);
    assert.match(readFileSync(logPaths[0], "utf8"), /fake jest ran: math\.test\.ts/);
}

function getCtxExecuteToolName(): string {
    return "mcp__plugin_context-mode_context-mode__ctx_execute";
}

test("test_ctx_execute_shell_test_command_is_denied_like_bash", test_denyCtxExecuteShellTestCommand);
function test_denyCtxExecuteShellTestCommand(): void {
    // The project has a package.json with a test script.
    const project = mkdtempSync(`${tmpdir()}/ctx-execute-`);
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
    writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
    // The hook gets a ctx_execute call with shell code that runs npm test.
    const input = JSON.stringify({ cwd: project, tool_name: getCtxExecuteToolName(), tool_input: { language: "shell", code: "npm test" }, settings: getHookSettings() });
    const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    // The hook denies the call and names the monitor command.
    assert.equal(JSON.parse(hook.stdout).hookSpecificOutput.permissionDecision, "deny");
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    // The background run finishes, so no test run is left behind.
    assert.match(waitForLog(logPaths[0]), /exit code: 0/);
}

test("test_ctx_execute_shell_code_without_test_command_passes", test_assertCtxExecuteNonTestShellCodePasses);
function test_assertCtxExecuteNonTestShellCodePasses(): void {
    // The project has a package.json.
    const project = mkdtempSync(`${tmpdir()}/ctx-execute-`);
    writeFileSync(`${project}/package.json`, "{}");
    // The hook gets a ctx_execute call with shell code that is not a test command.
    const input = JSON.stringify({ cwd: project, tool_name: getCtxExecuteToolName(), tool_input: { language: "shell", code: "ls" }, settings: getHookSettings() });
    const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    // The hook says nothing.
    assert.equal(hook.status, 0);
    assert.equal(hook.stdout, "");
}

// Obsolete: other languages with a test runner word are now denied. See blockNpmTestRules.test.ts.

test("hook: returns immediately, and the full-suite test run finishes in the background", test_assertFullSuiteRunFinishesInBackground);
function test_assertFullSuiteRunFinishesInBackground(): void {
    const project = mkdtempSync(`${tmpdir()}/background-run-`);
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
    writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
    const input = JSON.stringify({ cwd: project, tool_input: { command: "npm test" }, settings: getHookSettings() });
    const start = Date.now();
    const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    assert.ok(Date.now() - start < 2500, "the hook does not wait for the suite to finish");
    const reason: string = JSON.parse(hook.stdout).hookSpecificOutput.permissionDecisionReason;
    const monitorCommand = reason.match(/bun \S+monitorTestRun\.ts (\S+\.log)/);
    assert.ok(monitorCommand, reason);
    const monitor = spawnSync("bun", [getMonitorScriptPath(), monitorCommand[1], "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    assert.match(monitor.stdout, /exit code: 0/);
}
