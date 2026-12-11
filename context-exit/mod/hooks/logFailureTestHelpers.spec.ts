// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { createFakeEngine } from "./logFailureTestHelpers";
// async function assertCreateFakeEngineRecordsWrittenFile() {
//     // Create a chat with no files.
//     const { fakeEngine, fileWrites } = createFakeEngine({});
//     // Write one file.
//     await fakeEngine.fs.write("/work/p/a", "text");
//     // Check that the write was recorded.
//     expect(fileWrites).toEqual([{ path: "/work/p/a", text: "text" }]);
// }
// test("test_createFakeEngine_records_written_file", assertCreateFakeEngineRecordsWrittenFile);
