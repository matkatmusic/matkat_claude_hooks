// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createFakeEngine } from "./logHookFailureStubs";
//
// async function assertFakeEngineRecordsFileWrite() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Write one file.
//     await fakeEngine.fs.write("/work/p/a", "text");
//     // Check that the write is recorded.
//     expect(fileWrites).toEqual([{ path: "/work/p/a", text: "text" }]);
// }
// test("test_createFakeEngine_records_file_write", assertFakeEngineRecordsFileWrite);
