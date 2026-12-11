import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { getHookSettings, getHookTestEnv, getMonitorScriptPath } from "./blockNpmTestFixtures.ts";

// function test_getHookSettings_returns_the_four_hook_settings_with_text_values() {
//     // Call the function.
//     const hookSettings = getHookSettings();
//     // The four setting names are present.
//     assert.deepEqual(Object.keys(hookSettings).sort(), [
//         "CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS",
//         "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR",
//         "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS",
//         "CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS",
//     ]);
//     // Every value is text.
//     for (const value of Object.values(hookSettings))
//         assert.equal(typeof value, "string");
// }
// test("test_getHookSettings_returns_the_four_hook_settings_with_text_values", test_getHookSettings_returns_the_four_hook_settings_with_text_values);

// function test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout() {
//     // Call the function.
//     const hookSettings = getHookSettings();
//     // The timeout text is a whole number above zero.
//     const timeoutMs = Number(hookSettings.CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS);
//     assert.ok(Number.isInteger(timeoutMs));
//     assert.ok(timeoutMs > 0);
// }
// test("test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout", test_getHookSettings_gives_a_whole_number_of_milliseconds_for_the_timeout);

// function test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures() {
//     // Call the function.
//     const monitorScriptPath = getMonitorScriptPath();
//     // The path is the monitor script in this folder.
//     assert.equal(monitorScriptPath, `${import.meta.dirname}/monitorTestRun.ts`);
//     // The file exists.
//     assert.ok(existsSync(monitorScriptPath));
// }
// test("test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures", test_getMonitorScriptPath_points_to_the_monitor_script_next_to_the_fixtures);

// function resetEnvironmentVariable(name: string, savedValue: string | undefined) {
//     if (savedValue === undefined)
//         delete process.env[name];
//     else
//         process.env[name] = savedValue;
// }

// function test_getHookTestEnv_removes_the_two_node_test_variables() {
//     // Set the two node test variables.
//     const savedContext = process.env.NODE_TEST_CONTEXT;
//     const savedWorkerId = process.env.NODE_TEST_WORKER_ID;
//     process.env.NODE_TEST_CONTEXT = "child-v8";
//     process.env.NODE_TEST_WORKER_ID = "1";
//     // Call the function.
//     const hookTestEnv = getHookTestEnv();
//     // Put the two variables back as they were.
//     resetEnvironmentVariable("NODE_TEST_CONTEXT", savedContext);
//     resetEnvironmentVariable("NODE_TEST_WORKER_ID", savedWorkerId);
//     // The returned environment has neither variable.
//     assert.equal("NODE_TEST_CONTEXT" in hookTestEnv, false);
//     assert.equal("NODE_TEST_WORKER_ID" in hookTestEnv, false);
// }
// test("test_getHookTestEnv_removes_the_two_node_test_variables", test_getHookTestEnv_removes_the_two_node_test_variables);

// function test_getHookTestEnv_keeps_the_other_variables() {
//     // Call the function.
//     const hookTestEnv = getHookTestEnv();
//     // The PATH value is the same as the real one.
//     assert.equal(hookTestEnv.PATH, process.env.PATH);
// }
// test("test_getHookTestEnv_keeps_the_other_variables", test_getHookTestEnv_keeps_the_other_variables);

// function test_getHookTestEnv_does_not_change_the_real_environment() {
//     // Set a node test variable in the real environment.
//     const savedContext = process.env.NODE_TEST_CONTEXT;
//     process.env.NODE_TEST_CONTEXT = "child-v8";
//     // Call the function.
//     getHookTestEnv();
//     // Read the real value, then put it back as it was.
//     const valueAfterCall = process.env.NODE_TEST_CONTEXT;
//     if (savedContext === undefined)
//         delete process.env.NODE_TEST_CONTEXT;
//     else
//         process.env.NODE_TEST_CONTEXT = savedContext;
//     // The real environment still holds the variable.
//     assert.equal(valueAfterCall, "child-v8");
// }
// test("test_getHookTestEnv_does_not_change_the_real_environment", test_getHookTestEnv_does_not_change_the_real_environment);
