// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

function getHookSettings() {
    return {
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR: "/tmp/tasktools-npm-test",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS: "3600",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS: "120000",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS: "604800000",
    };
}

function getMonitorScriptPath(): string {
    return `${import.meta.dirname}/monitorTestRun.ts`;
}

// node --test sets these; if the hook inherits them, its nested node --test run skips the file.
function getHookTestEnv(): NodeJS.ProcessEnv {
    const hookTestEnv = { ...process.env };
    delete hookTestEnv.NODE_TEST_CONTEXT;
    delete hookTestEnv.NODE_TEST_WORKER_ID;
    return hookTestEnv;
}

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

function executeHook(project: string, command: string, env = getHookTestEnv()) {
    const input = JSON.stringify({ cwd: project, tool_input: { command }, settings: getHookSettings() });
    return spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env });
}

function getMonitorLogPaths(hookStdout: string): string[] {
    const reason: string = JSON.parse(hookStdout).hookSpecificOutput.permissionDecisionReason;
    const logPaths: string[] = [];
    for (const match of reason.matchAll(/bun \S+monitorTestRun\.ts (\S+\.log)/g))
        logPaths.push(match[1]);
    return logPaths;
}

function waitForLog(logPath: string): string {
    const monitor = spawnSync("bun", [getMonitorScriptPath(), logPath, "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    return monitor.stdout;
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

// test("hook: every test command in the line starts its own background run", () => {
//   const project = mkdtempSync(`${tmpdir()}/two-runs-`);
//   writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
//   writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
//   const hook = runHook(project, "npm test && node --test fast.test.js");
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 2, hook.stdout);
//   assert.notEqual(logPaths[0], logPaths[1]);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
//   assert.match(waitForLog(logPaths[1]), /exit code: 0/);
// });

// Obsolete: two commands are now multi-part, so nothing runs.
// test("test_two_test_commands_run_as_one_command_with_one_log", () => {
//   const project = makeNodeProject("two-runs-");
//   const hook = runHook(project, "npm test && node --test fast.test.js");
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
//   assert.equal(readFileSync(logPaths[0], "utf8").match(/pass 1/g)?.length, 2);
// });

// test("hook: a test command inside bash -c quotes is blocked too", () => {
//   const project = mkdtempSync(`${tmpdir()}/bash-c-`);
//   writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
//   writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
//   const hook = runHook(project, 'bash -c "npm test"');
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
// });

// Obsolete: a command with cd is now multi-part, so nothing runs.
// test("test_cd_with_a_home_variable_runs_the_tests", () => {
//   // The tests are in a folder under HOME, and the command names it with $HOME.
//   const home = mkdtempSync(`${tmpdir()}/fake-home-`);
//   mkdirSync(`${home}/project`);
//   writeFileSync(`${home}/project/a.test.js`, 'require("bun:test").test("a", () => {});');
//   const hook = runHook(home, 'cd "$HOME/project" && bun test', { ...HOOK_TEST_ENV, HOME: home });
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
//   assert.match(readFileSync(logPaths[0], "utf8"), /1 pass/);
// });

// Obsolete: a command with mkdir and cd is now multi-part, so nothing runs.
// test("test_mkdir_then_cd_then_test_runs_the_whole_command", () => {
//   // The folder after cd is made by the first step of the same command.
//   const chatFolder = mkdtempSync(`${tmpdir()}/mkdir-first-`);
//   const hook = runHook(chatFolder, `mkdir ${chatFolder}/x && cd ${chatFolder}/x && bun test`);
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   waitForLog(logPaths[0]);
//   assert.ok(existsSync(`${chatFolder}/x`));
//   assert.match(readFileSync(logPaths[0], "utf8"), /bun test/);
// });

function assertDeniedWithoutRun(command: string): void {
    const chatFolder = createNodeProject("unsafe-");
    const hook = executeHook(chatFolder, command);
    const output = JSON.parse(hook.stdout).hookSpecificOutput;
    assert.equal(output.permissionDecision, "deny");
    // assert.match(output.permissionDecisionReason, /Run the tests alone/);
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
// test("test_error_output_redirect_is_allowed", () => {
//   const project = makeNodeProject("error-redirect-");
//   const hook = runHook(project, "bun run test 2>&1");
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
// });

// test("hook: a cd into a folder that an earlier step makes lets the command run as typed", () => {
//   const project = mkdtempSync(`${tmpdir()}/new-dir-`);
//   writeFileSync(`${project}/package.json`, "{}");
//   const hook = runHook(project, "mkdir newdir && cd newdir && npm test");
//   assert.equal(hook.status, 0);
//   assert.equal(hook.stdout, "");
// });

// Obsolete: a command with cd is now multi-part, so nothing runs.
// test("test_cd_into_a_missing_folder_is_denied_and_the_log_ends_with_an_error", () => {
//   // The folder after cd does not exist.
//   const chatFolder = mkdtempSync(`${tmpdir()}/missing-cd-`);
//   const hook = runHook(chatFolder, `cd ${chatFolder}/missing && bun test`);
//   // The hook denies the call and names one log.
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   // The monitor ends, with a nonzero exit code, and the log names the missing folder.
//   assert.match(waitForLog(logPaths[0]), /exit code: [1-9]/);
//   assert.match(readFileSync(logPaths[0], "utf8"), /missing/);
// });

function createNodeProject(prefix: string): string {
    const project = mkdtempSync(`${tmpdir()}/${prefix}`);
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
    writeFileSync(`${project}/fast.test.js`, 'require("node:test").test("fast", () => {});');
    return project;
}

// Obsolete: a command with cd is now multi-part, so nothing runs.
// test("test_cd_into_a_node_project_from_a_plain_folder_is_denied", () => {
//   // The chat folder has no package.json. The folder after cd is a node project.
//   const chatFolder = mkdtempSync(`${tmpdir()}/plain-chat-`);
//   const project = makeNodeProject("cd-target-");
//   const hook = runHook(chatFolder, `cd ${project} && bun run test`);
//   // The hook denies the call and starts one background run, which finishes.
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   assert.match(waitForLog(logPaths[0]), /exit code: 0/);
// });

// test("test_cd_into_a_plain_folder_from_a_node_project_passes", () => {
//   // The chat folder is a node project. The folder after cd has no package.json.
//   const chatFolder = makeNodeProject("node-chat-");
//   const plainFolder = mkdtempSync(`${tmpdir()}/plain-target-`);
//   const hook = runHook(chatFolder, `cd ${plainFolder} && bun run test`);
//   // The hook says nothing.
//   assert.equal(hook.status, 0);
//   assert.equal(hook.stdout, "");
// });

// Obsolete: a command with cd is now multi-part, so nothing runs.
// test("test_cd_into_a_plain_folder_from_a_node_project_is_denied", () => {
//   // The chat folder is a node project. The folder after cd has no package.json.
//   const chatFolder = makeNodeProject("node-chat-");
//   const plainFolder = mkdtempSync(`${tmpdir()}/plain-target-`);
//   const hook = runHook(chatFolder, `cd ${plainFolder} && bun run test`);
//   // The hook denies the call and starts one background run, which finishes.
//   const logPaths = monitorLogPaths(hook.stdout);
//   assert.equal(logPaths.length, 1, hook.stdout);
//   waitForLog(logPaths[0]);
// });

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
// test("test_ctx_execute_non_shell_language_passes", () => {
//   // The project has a package.json.
//   const project = mkdtempSync(`${tmpdir()}/ctx-execute-`);
//   writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "node --test" } }));
//   // The hook gets a ctx_execute call in another language whose code contains npm test.
//   const input = JSON.stringify({ cwd: project, tool_name: CTX_EXECUTE_TOOL_NAME, tool_input: { language: "javascript", code: "npm test" }, settings: HOOK_SETTINGS });
//   const hook = spawnSync("bun", [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env: HOOK_TEST_ENV });
//   // The hook says nothing.
//   assert.equal(hook.status, 0);
//   assert.equal(hook.stdout, "");
// });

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
