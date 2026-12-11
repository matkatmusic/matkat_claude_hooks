// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createFailure, createFakeEngine, getDispatchPath, getUserDispatchPath } from "./logHookFailureStubs";
//
// function assertGetDispatchPathNamesDefaultSettingsFile() {
//     // Check that the path points at the default file next to the plugin.
//     expect(getDispatchPath()).toBe("/plug/../../dispatcher/dispatch.json");
// }
// test("test_getDispatchPath_names_default_settings_file", assertGetDispatchPathNamesDefaultSettingsFile);
//
// function assertGetUserDispatchPathNamesUserSettingsFile() {
//     // Check that the path points at the user file next to the plugin.
//     expect(getUserDispatchPath()).toBe("/plug/../../dispatcher/user-dispatch.json");
// }
// test("test_getUserDispatchPath_names_user_settings_file", assertGetUserDispatchPathNamesUserSettingsFile);
//
// async function assertCreateFakeEngineRecordsFileWrite() {
//     // Create a fake engine and write one file.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     await fakeEngine.fs.write("/work/p/a.txt", "hello");
//     // Check that the write was recorded and the file can be read back.
//     expect(fileWrites).toEqual([{ path: "/work/p/a.txt", text: "hello" }]);
//     expect(await fakeEngine.fs.read("/work/p/a.txt")).toBe("hello");
// }
// test("test_createFakeEngine_records_file_write", assertCreateFakeEngineRecordsFileWrite);
//
// async function assertCreateFakeEngineRecordsProcessRunAndExitCode() {
//     // Create a fake engine with exit code 1 and run one process.
//     const { fakeEngine, processRuns } = createFakeEngine({}, 1);
//     const result = await fakeEngine.process.run(["writer"], { stdin: "line" });
//     // Check that the run was recorded and the exit code is the one given.
//     expect(processRuns).toEqual([{ argv: ["writer"], stdin: "line" }]);
//     expect(result.exitCode).toBe(1);
// }
// test("test_createFakeEngine_records_process_run_and_exit_code", assertCreateFakeEngineRecordsProcessRunAndExitCode);
//
// function assertCreateFailureBuildsThrowFailureWithMessage() {
//     // Check that the failure is a throw with the given message.
//     expect(createFailure("boom")).toEqual({ kind: "throw", message: "boom", budget: 1 });
// }
// test("test_createFailure_builds_throw_failure_with_message", assertCreateFailureBuildsThrowFailureWithMessage);
//
