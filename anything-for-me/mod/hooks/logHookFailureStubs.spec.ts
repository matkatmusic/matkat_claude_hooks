// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createFakeEngine, getFailure } from './logHookFailureStubs';
//
// async function assertCreateFakeEngineKeepsTheWrittenFile() {
//     // An engine with no files.
//     const { engine, files } = createFakeEngine();
//     // Write one file.
//     await engine.fs.write('/work/p/a', 'text');
//     // The file map holds the written text.
//     expect(files.get('/work/p/a')).toEqual('text');
// }
//
// test('test_createFakeEngine_keeps_the_written_file', assertCreateFakeEngineKeepsTheWrittenFile);
//
// function assertGetFailureBuildsThrowFailureWithMessage() {
//     // The failure is a throw with the given message.
//     expect(getFailure('bad')).toEqual({ kind: 'throw', message: 'bad', budget: 0 } as never);
// }
//
// test('test_getFailure_builds_throw_failure_with_message', assertGetFailureBuildsThrowFailureWithMessage);
//
