import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHook, getHookSettings, getHookTestEnv, getMonitorLogPaths, getMonitorScriptPath, waitForLog } from "./blockNpmTestFixtures.ts";

function createTemporaryFolder(): string {
    return mkdtempSync(`${tmpdir()}/fixtures-test-`);
}

function test_getHookSettings_returns_the_four_hook_settings_with_text_values() {
    // Call the function.
    const hookSettings = getHookSettings();
    // The four setting names are present.
    assert.deepEqual(Object.keys(hookSettings).sort(), [
        "CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS",
        "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR",
        "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS",
        "CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS",
    ]);
    // Every value is text.
    for (const value of Object.values(hookSettings))
        assert.equal(typeof value, "string");
}
test("test_getHookSettings_returns_the_four_hook_settings_with_text_values", test_getHookSettings_returns_the_four_hook_settings_with_text_values);

function test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout() {
    // Call the function.
    const hookSettings = getHookSettings();
    // The timeout text is a whole number above zero.
    const timeoutMs = Number(hookSettings.CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS);
    assert.ok(Number.isInteger(timeoutMs));
    assert.ok(timeoutMs > 0);
}
test("test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout", test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout);

function test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures() {
    // Call the function.
    const monitorScriptPath = getMonitorScriptPath();
    // The path is the monitor script in this folder.
    assert.equal(monitorScriptPath, `${import.meta.dirname}/monitorTestRun.ts`);
    // The file exists.
    assert.ok(existsSync(monitorScriptPath));
}
test("test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures", test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures);

function test_getHookTestEnv_removes_the_two_node_test_variables() {
    // Set the two node test variables.
    const savedContext = process.env.NODE_TEST_CONTEXT;
    const savedWorkerId = process.env.NODE_TEST_WORKER_ID;
    process.env.NODE_TEST_CONTEXT = "child-v8";
    process.env.NODE_TEST_WORKER_ID = "1";
    // Call the function.
    const hookTestEnv = getHookTestEnv();
    // Put the two variables back as they were.
    if (savedContext === undefined)
        delete process.env.NODE_TEST_CONTEXT;
    else
        process.env.NODE_TEST_CONTEXT = savedContext;
    if (savedWorkerId === undefined)
        delete process.env.NODE_TEST_WORKER_ID;
    else
        process.env.NODE_TEST_WORKER_ID = savedWorkerId;
    // The returned environment has neither variable.
    assert.equal("NODE_TEST_CONTEXT" in hookTestEnv, false);
    assert.equal("NODE_TEST_WORKER_ID" in hookTestEnv, false);
}
test("test_getHookTestEnv_removes_the_two_node_test_variables", test_getHookTestEnv_removes_the_two_node_test_variables);

function test_getHookTestEnv_keeps_the_other_variables() {
    // Call the function.
    const hookTestEnv = getHookTestEnv();
    // The PATH value is the same as the real one.
    assert.equal(hookTestEnv.PATH, process.env.PATH);
}
test("test_getHookTestEnv_keeps_the_other_variables", test_getHookTestEnv_keeps_the_other_variables);

function test_getHookTestEnv_does_not_change_the_real_environment() {
    // Set a node test variable in the real environment.
    const savedContext = process.env.NODE_TEST_CONTEXT;
    process.env.NODE_TEST_CONTEXT = "child-v8";
    // Call the function.
    getHookTestEnv();
    // Read the real value, then put it back as it was.
    const valueAfterCall = process.env.NODE_TEST_CONTEXT;
    if (savedContext === undefined)
        delete process.env.NODE_TEST_CONTEXT;
    else
        process.env.NODE_TEST_CONTEXT = savedContext;
    // The real environment still holds the variable.
    assert.equal(valueAfterCall, "child-v8");
}
test("test_getHookTestEnv_does_not_change_the_real_environment", test_getHookTestEnv_does_not_change_the_real_environment);

function test_executeHook_exits_with_zero_and_prints_nothing_for_a_command_that_is_not_a_test_run() {
    // Make an empty project folder.
    const project = createTemporaryFolder();
    // Run the hook with a command that is not a test run.
    const hook = executeHook(project, "echo hello");
    // The hook exits with zero and prints nothing.
    assert.equal(hook.status, 0, hook.stderr);
    assert.equal(hook.stdout, "");
}
test("test_executeHook_exits_with_zero_and_prints_nothing_for_a_command_that_is_not_a_test_run", test_executeHook_exits_with_zero_and_prints_nothing_for_a_command_that_is_not_a_test_run);

function test_executeHook_prints_a_deny_decision_for_a_test_run() {
    // Make a project folder whose test script succeeds at once.
    const project = createTemporaryFolder();
    writeFileSync(`${project}/package.json`, JSON.stringify({ scripts: { test: "true" } }));
    // Run the hook with a test command.
    const hook = executeHook(project, "npm test");
    // The hook exits with zero and prints a deny decision.
    assert.equal(hook.status, 0, hook.stderr);
    assert.equal(JSON.parse(hook.stdout).hookSpecificOutput.permissionDecision, "deny");
}
test("test_executeHook_prints_a_deny_decision_for_a_test_run", test_executeHook_prints_a_deny_decision_for_a_test_run);

function test_executeHook_with_an_empty_command_prints_nothing() {
    // Make an empty project folder.
    const project = createTemporaryFolder();
    // Run the hook with an empty command.
    const hook = executeHook(project, "");
    // The hook prints nothing.
    assert.equal(hook.stdout, "");
}
test("test_executeHook_with_an_empty_command_prints_nothing", test_executeHook_with_an_empty_command_prints_nothing);

function test_getMonitorLogPaths_returns_the_log_path_from_the_monitor_command() {
    // Make hook output whose reason holds one monitor command.
    const hookStdout = JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: "Run: bun /x/monitorTestRun.ts /tmp/a/run-1.log" } });
    // Call the function.
    const logPaths = getMonitorLogPaths(hookStdout);
    // The one log path comes back.
    assert.deepEqual(logPaths, ["/tmp/a/run-1.log"]);
}
test("test_getMonitorLogPaths_returns_the_log_path_from_the_monitor_command", test_getMonitorLogPaths_returns_the_log_path_from_the_monitor_command);

function test_getMonitorLogPaths_returns_every_log_path_in_order() {
    // Make hook output whose reason holds two monitor commands.
    const reason = "First: bun /x/monitorTestRun.ts /tmp/first.log and second: bun /x/monitorTestRun.ts /tmp/second.log";
    const hookStdout = JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: reason } });
    // Call the function.
    const logPaths = getMonitorLogPaths(hookStdout);
    // Both log paths come back in the order of the text.
    assert.deepEqual(logPaths, ["/tmp/first.log", "/tmp/second.log"]);
}
test("test_getMonitorLogPaths_returns_every_log_path_in_order", test_getMonitorLogPaths_returns_every_log_path_in_order);

function test_getMonitorLogPaths_returns_an_empty_list_when_the_reason_has_no_monitor_command() {
    // Make hook output whose reason holds no monitor command.
    const hookStdout = JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: "denied" } });
    // Call the function.
    const logPaths = getMonitorLogPaths(hookStdout);
    // The list is empty.
    assert.deepEqual(logPaths, []);
}
test("test_getMonitorLogPaths_returns_an_empty_list_when_the_reason_has_no_monitor_command", test_getMonitorLogPaths_returns_an_empty_list_when_the_reason_has_no_monitor_command);

function test_getMonitorLogPaths_ignores_a_path_that_does_not_end_in_log() {
    // Make hook output whose monitor command has a path that does not end in .log.
    const hookStdout = JSON.stringify({ hookSpecificOutput: { permissionDecisionReason: "bun /x/monitorTestRun.ts /tmp/a.txt" } });
    // Call the function.
    const logPaths = getMonitorLogPaths(hookStdout);
    // The list is empty.
    assert.deepEqual(logPaths, []);
}
test("test_getMonitorLogPaths_ignores_a_path_that_does_not_end_in_log", test_getMonitorLogPaths_ignores_a_path_that_does_not_end_in_log);

function test_getMonitorLogPaths_throws_when_the_output_is_not_json() {
    // Call the function with text that is not JSON.
    // The call throws.
    assert.throws(() => getMonitorLogPaths("not json"));
}
test("test_getMonitorLogPaths_throws_when_the_output_is_not_json", test_getMonitorLogPaths_throws_when_the_output_is_not_json);

function test_waitForLog_returns_the_finished_run_text_when_the_done_file_exists() {
    // Make a log path and write its done file.
    const logPath = `${createTemporaryFolder()}/run.log`;
    writeFileSync(`${logPath}.done`, "exit code: 0");
    // Call the function.
    const monitorOutput = waitForLog(logPath);
    // The output says the run finished and holds the done file text and the log path.
    assert.match(monitorOutput, /TEST RUN FINISHED/);
    assert.match(monitorOutput, /exit code: 0/);
    assert.match(monitorOutput, new RegExp(`Full log: ${logPath}`));
}
test("test_waitForLog_returns_the_finished_run_text_when_the_done_file_exists", test_waitForLog_returns_the_finished_run_text_when_the_done_file_exists);

function test_waitForLog_returns_the_finished_run_text_when_the_done_file_is_empty() {
    // Make a log path and write an empty done file.
    const logPath = `${createTemporaryFolder()}/run.log`;
    writeFileSync(`${logPath}.done`, "");
    // Call the function.
    const monitorOutput = waitForLog(logPath);
    // The output still says the run finished.
    assert.match(monitorOutput, /TEST RUN FINISHED/);
}
test("test_waitForLog_returns_the_finished_run_text_when_the_done_file_is_empty", test_waitForLog_returns_the_finished_run_text_when_the_done_file_is_empty);
