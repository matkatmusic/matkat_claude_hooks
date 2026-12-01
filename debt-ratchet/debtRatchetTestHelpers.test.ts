#!/usr/bin/env bun
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { DEBT_LIMITS, DEBT_SETTINGS } from "./debtRatchetTestHelpers.ts";

// weak test (2): compares two constants of the test helper file
// test("DEBT_LIMITS matches the numbers in DEBT_SETTINGS", () => {
//   assert.equal(DEBT_LIMITS.maxFileLines, Number(DEBT_SETTINGS.CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES));
//   assert.equal(DEBT_LIMITS.debtTarget, Number(DEBT_SETTINGS.CLAUDE_HOOKS_DEBT_RATCHET_DEBT_TARGET));
//   assert.equal(DEBT_LIMITS.fixBatchSize, Number(DEBT_SETTINGS.CLAUDE_HOOKS_DEBT_RATCHET_FIX_BATCH_SIZE));
//   assert.equal(DEBT_LIMITS.minFileDebt, Number(DEBT_SETTINGS.CLAUDE_HOOKS_DEBT_RATCHET_MIN_FILE_DEBT));
// });

import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook } from "./debtRatchetTestHelpers.ts";

test("test_executeHook_throws_when_the_hook_crashes", () => {
    // Scenario: the hook crashes because the transcript file does not exist.
    // Step: run the hook with a missing transcript path. Check that the helper throws and shows the hook error.
    assert.throws(() => executeHook({ session_id: "crash", transcript_path: "/no/such/transcript.jsonl" }), /ENOENT/);
});
