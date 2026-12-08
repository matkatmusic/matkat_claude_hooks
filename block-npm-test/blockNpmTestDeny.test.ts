// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { executeHook, getHookSettings, getHookTestEnv, getMonitorLogPaths, waitForLog } from "./blockNpmTestFixtures.ts";

// Obsolete: two commands are now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

// Obsolete: a command with mkdir and cd is now multi-part, so nothing runs.

function assertDeniedWithoutRun(command: string): void {
    const chatFolder = createNodeProject("unsafe-");
    const hook = executeHook(chatFolder, command);
    const output = JSON.parse(hook.stdout).hookSpecificOutput;
    assert.equal(output.permissionDecision, "deny");
    assert.doesNotMatch(output.permissionDecisionReason, /monitorTestRun/);
    assert.equal(existsSync(`${chatFolder}/marker`), false);
}

test("test_another_command_next_to_a_test_is_denied_without_a_run", test_denyOtherCommandNextToTest);
function test_denyOtherCommandNextToTest(): void {
    assertDeniedWithoutRun("touch marker && bun test");
    assertDeniedWithoutRun("bun test; touch marker");
    assertDeniedWithoutRun("bun test\ntouch marker");
    assertDeniedWithoutRun("bun test & touch marker");
    assertDeniedWithoutRun("bun test || touch marker");
}

test("test_command_substitution_is_denied_without_a_run", test_denyCommandSubstitution);
function test_denyCommandSubstitution(): void {
    assertDeniedWithoutRun("cd $(touch marker) && bun test");
    assertDeniedWithoutRun("bun test `touch marker`");
}

test("test_pipes_and_file_redirects_are_denied_without_a_run", test_denyPipesAndFileRedirects);
function test_denyPipesAndFileRedirects(): void {
    assertDeniedWithoutRun("bun test | tee marker");
    assertDeniedWithoutRun("bun test > marker");
    assertDeniedWithoutRun("bun test 2>&1marker");
}

test("test_a_command_hidden_by_quotes_or_a_shell_is_denied_without_a_run", test_denyCommandHiddenByQuotesOrShell);
function test_denyCommandHiddenByQuotesOrShell(): void {
    assertDeniedWithoutRun('A="x bun test x" touch marker; bun test');
    assertDeniedWithoutRun("A=x bun test touch marker; bun test");
    assertDeniedWithoutRun('bash -c "bun test"');
}

// Obsolete: 2>&1 is now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

function createNodeProject(prefix: string): string {
    const project = mkdtempSync(`${tmpdir()}/${prefix}`);
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
    writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
    return project;
}

// Obsolete: a command with cd is now multi-part, so nothing runs.


// Obsolete: a command with cd is now multi-part, so nothing runs.

test("test_plain_bun_test_in_a_plain_folder_is_denied", test_denyPlainBunTestInPlainFolder);
function test_denyPlainBunTestInPlainFolder(): void {
    // The chat folder has no package.json and the command has no cd.
    const plainFolder = mkdtempSync(`${tmpdir()}/plain-same-`);
    const hook = executeHook(plainFolder, "bun test");
    // The hook denies the call and starts one background run, which finishes.
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    waitForLog(logPaths[0]);
}

function executeHookAtFrozenTime(cwd: string): string {
    const clockPath = `${cwd}/frozenClock.js`;
    writeFileSync(clockPath, "Date.now = () => 1000000000000;\n");
    const input = JSON.stringify({ cwd, tool_input: { command: "bun test" }, settings: getHookSettings() });
    const hook = spawnSync("bun", ["--preload", clockPath, `${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: getHookTestEnv() });
    const logPath = getMonitorLogPaths(hook.stdout)[0];
    return logPath;
}

function test_assertRunsOfOneMillisecondGetDifferentLogs(): void {
    const plainFolder = mkdtempSync(`${tmpdir()}/plain-same-time-`);
    const firstLogPath = executeHookAtFrozenTime(plainFolder);
    const secondLogPath = executeHookAtFrozenTime(plainFolder);
    assert.notEqual(firstLogPath, secondLogPath);
}

test("test_two_runs_in_one_millisecond_get_different_logs", test_assertRunsOfOneMillisecondGetDifferentLogs);

test("test_plain_bun_run_test_in_a_node_project_is_denied", test_denyBunRunTestInNodeProject);
function test_denyBunRunTestInNodeProject(): void {
    // The chat folder is a node project and the command has no cd.
    const project = createNodeProject("same-folder-");
    const hook = executeHook(project, "bun run test");
    // The hook denies the call and starts one background run, which finishes.
    const logPaths = getMonitorLogPaths(hook.stdout);
    assert.equal(logPaths.length, 1, hook.stdout);
    assert.match(waitForLog(logPaths[0]), /exit code: 0/);
}
