#!/usr/bin/env bun
// findFreePartPath gives the name of the next part file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findFreePartPath } from "./findFreePartPath.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

test("test_a_source_part_skips_the_name_of_a_test_only_part", { timeout: 60000 }, () => {
    const repo = createSplitRepo({ "a.ts": "export {};\n", "aPart2.test.ts": "export {};\n" });
    assert.equal(findFreePartPath(`${repo}/a.ts`), `${repo}/aPart3.ts`);
});

test("test_a_test_part_keeps_the_test_ending_and_skips_a_source_part", { timeout: 60000 }, () => {
    const repo = createSplitRepo({ "a.ts": "export {};\n", "aPart2.ts": "export {};\n" });
    assert.equal(findFreePartPath(`${repo}/a.test.ts`), `${repo}/aPart3.test.ts`);
});
