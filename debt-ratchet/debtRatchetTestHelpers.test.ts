#!/usr/bin/env bun

// weak test (2): compares two constants of the test helper file

import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook } from "./debtRatchetTestHelpers.ts";

test("test_executeHook_throws_when_the_hook_crashes", () => {
    // Scenario: the hook crashes because the transcript file does not exist.
    // Step: run the hook with a missing transcript path. Check that the helper throws and shows the hook error.
    assert.throws(() => executeHook({ session_id: "crash", transcript_path: "/no/such/transcript.jsonl" }), /ENOENT/);
});
