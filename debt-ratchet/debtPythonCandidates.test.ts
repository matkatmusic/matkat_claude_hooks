#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listTestFileCandidates } from "./debtCompute.ts";

test("test_python_test_candidates_are_beside_the_file_and_in_repo_tests", () => {
    // listTestFileCandidates("/r/pkg/a.py", "/r") equals ["/r/pkg/test_a.py", "/r/tests/test_a.py"].
    assert.deepEqual(listTestFileCandidates("/r/pkg/a.py", "/r"), ["/r/pkg/test_a.py", "/r/tests/test_a.py"]);
});
