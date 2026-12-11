// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { On } from "claude-code";
import { createCheckerStubRecords, registerModelStubs } from "./checkerStubHandlers";

// function assertRegisterModelStubsRecordsSubmittedText() {
//     // Create a fake `on` that keeps each registered hook by name.
//     const hooks: Record<string, (_$: unknown, e: unknown) => unknown> = {};
//     function storeHook(name: string, hook: (_$: unknown, e: unknown) => unknown) {
//         hooks[name] = hook;
//     }
//     const records = createCheckerStubRecords();
//     registerModelStubs(storeHook as unknown as On, records, [], true);
//     // Submit one prompt through the stub.
//     hooks["prompt.submit"]?.(undefined, { text: "hello" });
//     // Check that the text is recorded.
//     expect(records.submittedTexts).toEqual(["hello"]);
// }
// test("test_registerModelStubs_records_submitted_text", assertRegisterModelStubsRecordsSubmittedText);
