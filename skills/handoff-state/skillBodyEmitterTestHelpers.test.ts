// The test helpers of the /handoff-state skill body do what their names say.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { realpathSync, statSync } from "node:fs";
import { basename } from "node:path";
import { createFolder, getEmitterPath, getSessionId, getTemplatePath } from "./skillBodyEmitterTestHelpers.ts";

// function test_getSessionId_returns_the_fixed_session_id(): void {
//     // Call the helper.
//     const sessionId = getSessionId();
//     // The value is the fixed id of the tests.
//     assert.equal(sessionId, "abcdef12-3456-7890-abcd-ef1234567890");
// }

// function test_getSessionId_returns_the_same_value_on_each_call(): void {
//     // Call the helper two times.
//     const firstSessionId = getSessionId();
//     const secondSessionId = getSessionId();
//     // Both values are the same.
//     assert.equal(firstSessionId, secondSessionId);
// }

// function test_getTemplatePath_points_to_an_existing_file(): void {
//     // Call the helper.
//     const templatePath = getTemplatePath();
//     // The path is a file that exists.
//     assert.ok(statSync(templatePath).isFile());
// }

// function test_getTemplatePath_points_to_the_idle_state_template(): void {
//     // Call the helper.
//     const templatePath = getTemplatePath();
//     // The file name is the name of the idle state template.
//     assert.equal(basename(templatePath), "idle-state-template.json");
// }

// function test_getEmitterPath_points_to_an_existing_file(): void {
//     // Call the helper.
//     const emitterPath = getEmitterPath();
//     // The path is a file that exists.
//     assert.ok(statSync(emitterPath).isFile());
// }

// function test_getEmitterPath_points_to_the_skill_body_emitter(): void {
//     // Call the helper.
//     const emitterPath = getEmitterPath();
//     // The file name is the name of the emitter.
//     assert.equal(basename(emitterPath), "skillBodyEmitter.ts");
// }

// function test_createFolder_makes_an_existing_folder(): void {
//     // Call the helper.
//     const folder = createFolder();
//     // The path is a folder that exists.
//     assert.ok(statSync(folder).isDirectory());
// }

// function test_createFolder_makes_an_empty_folder(): void {
//     // Call the helper.
//     const folder = createFolder();
//     // List every entry of the folder, hidden entries too.
//     const result = spawnSync("ls", ["-A", folder], { encoding: "utf8" });
//     // The folder holds nothing.
//     assert.equal(result.stdout, "");
// }

// function test_createFolder_returns_the_real_path(): void {
//     // Call the helper.
//     const folder = createFolder();
//     // The returned path equals its real path, so it has no link.
//     assert.equal(folder, realpathSync(folder));
// }

// function test_createFolder_name_holds_a_space(): void {
//     // Call the helper.
//     const folder = createFolder();
//     // The folder name holds a space.
//     assert.ok(basename(folder).includes(" "));
// }

// function test_createFolder_makes_a_new_folder_on_each_call(): void {
//     // Call the helper two times.
//     const firstFolder = createFolder();
//     const secondFolder = createFolder();
//     // The two paths differ.
//     assert.notEqual(firstFolder, secondFolder);
// }

// test("test_getSessionId_returns_the_fixed_session_id", test_getSessionId_returns_the_fixed_session_id);
// test("test_getSessionId_returns_the_same_value_on_each_call", test_getSessionId_returns_the_same_value_on_each_call);
// test("test_getTemplatePath_points_to_an_existing_file", test_getTemplatePath_points_to_an_existing_file);
// test("test_getTemplatePath_points_to_the_idle_state_template", test_getTemplatePath_points_to_the_idle_state_template);
// test("test_getEmitterPath_points_to_an_existing_file", test_getEmitterPath_points_to_an_existing_file);
// test("test_getEmitterPath_points_to_the_skill_body_emitter", test_getEmitterPath_points_to_the_skill_body_emitter);
// test("test_createFolder_makes_an_existing_folder", test_createFolder_makes_an_existing_folder);
// test("test_createFolder_makes_an_empty_folder", test_createFolder_makes_an_empty_folder);
// test("test_createFolder_returns_the_real_path", test_createFolder_returns_the_real_path);
// test("test_createFolder_name_holds_a_space", test_createFolder_name_holds_a_space);
// test("test_createFolder_makes_a_new_folder_on_each_call", test_createFolder_makes_a_new_folder_on_each_call);
