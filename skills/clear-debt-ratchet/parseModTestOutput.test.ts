#!/usr/bin/env bun
// parseModTestOutput reads which mod files did not load.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listSourceFailures, parseLoadFailures } from "./parseModTestOutput.ts";

test("test_a_file_that_did_not_load_is_a_load_failure", () => {
    // one test file with its error line
    const output = "hooks/a.test.ts:\n(fail) the file did not load\n  bad import\n";
    assert.deepEqual(parseLoadFailures(output), [{ filePath: "hooks/a.test.ts", errorText: "bad import" }]);
});

test("test_a_failed_probe_names_the_probed_file", () => {
    // the probe a.probe.test.ts imports a.ts
    const failures = [{ filePath: "a.probe.test.ts", errorText: "bad import" }];
    const probedFiles = new Map([["a.probe.test.ts", "a.ts"]]);
    assert.deepEqual(listSourceFailures(failures, probedFiles), [{ filePath: "a.ts", errorText: "bad import" }]);
});
