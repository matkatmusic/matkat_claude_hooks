// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { createFakeEngine } from './logHookFailureStubs';
//
// async function assertFakeEngineKeepsTheWrittenText() {
//     // An engine with no files.
//     const { engine, files } = createFakeEngine();
//     // Write one file.
//     await engine.fs.write('/work/p/a', 'text');
//     // The file map holds the written text.
//     expect(files.get('/work/p/a')).toEqual('text');
// }
//
// test('test_createFakeEngine_keeps_the_written_text', assertFakeEngineKeepsTheWrittenText);
//
