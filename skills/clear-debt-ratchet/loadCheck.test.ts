#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isLoadCandidate, listLoadFailures } from "./loadCheck.ts";
import { createLoadFolder } from "./loadCheckTestHelpers.ts";

test("test_file_that_throws_at_load_is_a_failure", () => {
    const folder = createLoadFolder();
    // Load a file that throws.
    const failures = listLoadFailures([`${folder}/throws.ts`]);
    // The file is the one failure.
    assert.equal(failures.length, 1);
    assert.equal(failures[0].filePath, `${folder}/throws.ts`);
    // The failure carries error text.
    assert.notEqual(failures[0].errorText, "");
});

test("test_file_that_loads_is_not_a_failure", () => {
    const folder = createLoadFolder();
    // Load a good file.
    const failures = listLoadFailures([`${folder}/loads.ts`]);
    // There is no failure.
    assert.deepEqual(failures, []);
});

test("test_error_text_is_the_error_line_and_not_the_source_line", () => {
    const folder = createLoadFolder();
    // Load a file that throws, with a source line that also holds "Error:".
    const failures = listLoadFailures([`${folder}/named.ts`]);
    // The text is the error line of bun, not a source line.
    assert.equal(failures[0].errorText.startsWith("error:"), true);
});

test("test_file_that_never_ends_gives_timed_out", () => {
    const folder = createLoadFolder();
    // Load a file that never ends, with a short time limit.
    const failures = listLoadFailures([`${folder}/endless.ts`], 500);
    // The text says that the load timed out.
    assert.equal(failures[0].errorText, "timed out");
});

test("test_file_with_import_work_is_not_a_candidate", () => {
    // A file with import work is refused.
    assert.equal(isLoadCandidate("/a/program.ts", true), false);
    // The same file without import work is accepted.
    assert.equal(isLoadCandidate("/a/program.ts", false), true);
});

test("test_test_file_is_not_a_candidate", () => {
    // Both kinds of test file are refused.
    assert.equal(isLoadCandidate("/a/program.test.ts", false), false);
    assert.equal(isLoadCandidate("/a/program.spec.ts", false), false);
    // A file that is not TypeScript is refused.
    assert.equal(isLoadCandidate("/a/program.js", false), false);
    // A plain TypeScript file is accepted.
    assert.equal(isLoadCandidate("/a/program.ts", false), true);
});
