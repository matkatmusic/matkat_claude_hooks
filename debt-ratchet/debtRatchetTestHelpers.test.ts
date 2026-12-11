// #!/usr/bin/env bun

// weak test (2): compares two constants of the test helper file

import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook } from "./debtRatchetTestHelpers.ts";

// function executeHookWithMissingTranscript(): string {
//     return executeHook({ session_id: "crash", transcript_path: "/no/such/transcript.jsonl" });
// }

// function assertExecuteHookThrowsWhenHookCrashes(): void {
//     // Scenario: the hook crashes, because the transcript file is missing. The helper must throw.
//     assert.throws(executeHookWithMissingTranscript, /ENOENT/);
// }
// test("test_executeHook_throws_when_the_hook_crashes", assertExecuteHookThrowsWhenHookCrashes);
