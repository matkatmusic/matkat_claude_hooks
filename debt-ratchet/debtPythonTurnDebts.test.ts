#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectTestFiles } from "./debtRatchetTurnDebts.ts";

test("test_python_test_file_is_collected_as_test_file", () => {
    // collectTestFiles(["/r/test_a.py", "/r/a.py"]) equals ["/r/test_a.py"].
    assert.deepEqual(collectTestFiles(["/r/test_a.py", "/r/a.py"]), ["/r/test_a.py"]);
});
