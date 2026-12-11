// No test, because the function starts a program the script could not name: - getHookOutcome
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createProjectFolder, createProjectWithSubfolder, getCtxExecuteToolName, getDeployScript } from "./blockNpmTestRulesFixtures.ts";

// function test_getCtxExecuteToolName_returns_the_context_mode_execute_tool_name() {
//     // Call the function.
//     const toolName = getCtxExecuteToolName();
//     // The name is the full tool name of the context-mode execute tool.
//     assert.equal(toolName, "mcp__plugin_context-mode_context-mode__ctx_execute");
// }
// test("test_getCtxExecuteToolName_returns_the_context_mode_execute_tool_name", test_getCtxExecuteToolName_returns_the_context_mode_execute_tool_name);

// function test_getDeployScript_returns_a_script_that_runs_tests_and_then_deploys() {
//     // Call the function.
//     const deployScript = getDeployScript();
//     // The script runs the tests first and the deploy script second.
//     assert.equal(deployScript, "bun test && ./deploy.sh");
// }
// test("test_getDeployScript_returns_a_script_that_runs_tests_and_then_deploys", test_getDeployScript_returns_a_script_that_runs_tests_and_then_deploys);

// function test_createProjectFolder_with_no_scripts_makes_a_folder_without_package_json() {
//     // Call the function with no scripts.
//     const folder = createProjectFolder();
//     // The folder exists.
//     assert.ok(statSync(folder).isDirectory());
//     // The folder has no package.json.
//     assert.equal(existsSync(`${folder}/package.json`), false);
// }
// test("test_createProjectFolder_with_no_scripts_makes_a_folder_without_package_json", test_createProjectFolder_with_no_scripts_makes_a_folder_without_package_json);

// function test_createProjectFolder_with_scripts_writes_them_to_package_json() {
//     // Call the function with one script.
//     const folder = createProjectFolder({ test: "echo hi" });
//     // The package.json holds the script.
//     const packageJson = JSON.parse(readFileSync(`${folder}/package.json`, "utf8"));
//     assert.deepEqual(packageJson, { scripts: { test: "echo hi" } });
// }
// test("test_createProjectFolder_with_scripts_writes_them_to_package_json", test_createProjectFolder_with_scripts_writes_them_to_package_json);

// function test_createProjectFolder_with_empty_scripts_still_writes_package_json() {
//     // Call the function with an empty scripts object.
//     const folder = createProjectFolder({});
//     // The package.json exists and holds an empty scripts object.
//     const packageJson = JSON.parse(readFileSync(`${folder}/package.json`, "utf8"));
//     assert.deepEqual(packageJson, { scripts: {} });
// }
// test("test_createProjectFolder_with_empty_scripts_still_writes_package_json", test_createProjectFolder_with_empty_scripts_still_writes_package_json);

// function test_createProjectFolder_makes_a_new_folder_on_each_call() {
//     // Call the function two times.
//     const firstFolder = createProjectFolder();
//     const secondFolder = createProjectFolder();
//     // The two folders are not the same.
//     assert.notEqual(firstFolder, secondFolder);
// }
// test("test_createProjectFolder_makes_a_new_folder_on_each_call", test_createProjectFolder_makes_a_new_folder_on_each_call);

// function test_createProjectWithSubfolder_writes_the_chat_scripts_to_the_folder_package_json() {
//     // Call the function with different scripts for the folder and the subfolder.
//     const folder = createProjectWithSubfolder({ test: "chat" }, { test: "sub" });
//     // The package.json of the folder holds the chat scripts.
//     const packageJson = JSON.parse(readFileSync(`${folder}/package.json`, "utf8"));
//     assert.deepEqual(packageJson, { scripts: { test: "chat" } });
// }
// test("test_createProjectWithSubfolder_writes_the_chat_scripts_to_the_folder_package_json", test_createProjectWithSubfolder_writes_the_chat_scripts_to_the_folder_package_json);

// function test_createProjectWithSubfolder_writes_the_subfolder_scripts_to_the_subfolder_package_json() {
//     // Call the function with different scripts for the folder and the subfolder.
//     const folder = createProjectWithSubfolder({ test: "chat" }, { test: "sub" });
//     // The subfolder x exists and its package.json holds the subfolder scripts.
//     assert.ok(statSync(`${folder}/x`).isDirectory());
//     const packageJson = JSON.parse(readFileSync(`${folder}/x/package.json`, "utf8"));
//     assert.deepEqual(packageJson, { scripts: { test: "sub" } });
// }
// test("test_createProjectWithSubfolder_writes_the_subfolder_scripts_to_the_subfolder_package_json", test_createProjectWithSubfolder_writes_the_subfolder_scripts_to_the_subfolder_package_json);

// function test_createProjectWithSubfolder_with_empty_scripts_writes_empty_scripts_to_both_files() {
//     // Call the function with empty scripts for both.
//     const folder = createProjectWithSubfolder({}, {});
//     // Both package.json files hold an empty scripts object.
//     assert.deepEqual(JSON.parse(readFileSync(`${folder}/package.json`, "utf8")), { scripts: {} });
//     assert.deepEqual(JSON.parse(readFileSync(`${folder}/x/package.json`, "utf8")), { scripts: {} });
// }
// test("test_createProjectWithSubfolder_with_empty_scripts_writes_empty_scripts_to_both_files", test_createProjectWithSubfolder_with_empty_scripts_writes_empty_scripts_to_both_files);
