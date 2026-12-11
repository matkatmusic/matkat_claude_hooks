#!/usr/bin/env bun
// splitLongFiles moves each test to the test file of its function, also after two cuts.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { splitLongFiles } from "./splitLongFiles.ts";
import { createSplitRepo, formatFunctions } from "./splitTestHelper.ts";
import { assertTheTestsFollowTheCode, formatNameTests, listValueNames } from "./moveTestsAfterCutsTestHelpers.ts";

// 13 functions of 14 lines with a limit of 80 need Part2 and Part3.
test("test_each_test_follows_its_function_also_after_two_cuts", { timeout: 60000 }, () => {
    const names = listValueNames();
    const repo = createSplitRepo({ "a.ts": formatFunctions(13, 14), "a.test.ts": formatNameTests(names) });
    splitLongFiles(repo, [`${repo}/a.ts`], 80);
    let testCount = 0;
    for (const stem of ["a", "aPart2", "aPart3"])
        testCount += assertTheTestsFollowTheCode(repo, stem, names);
    assert.equal(testCount, 13);
});
