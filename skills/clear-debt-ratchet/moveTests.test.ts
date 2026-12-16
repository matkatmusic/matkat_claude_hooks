#!/usr/bin/env bun
// moveTests moves the tests of the moved functions to the test file of the new file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { moveTests } from "./moveTests.ts";
import { createSplitRepo } from "./splitTestHelper.ts";
import { assertBothTestFilesPassAlone, assertTheTestFileGoesToAHelperUnchanged, Blocks, executeMove, readTests } from "./moveTestsTestHelpers.ts";

// get is not a part of getAll, so the test of getAll stays.
test("test_only_the_tests_of_moved_names_move", { timeout: 60000 }, () => {
    const { repo, left } = executeMove(`${Blocks.kept}\n${Blocks.moved}\n${Blocks.mixed}\n${Blocks.noName}`);
    assert.deepEqual(left, []);
    assert.equal(readTests(repo, "aPart2.test.ts"), `import { test, expect } from "bun:test";\nimport { get } from "./aPart2.ts";\n\n${Blocks.moved}`);
    const oldText = readTests(repo, "a.test.ts");
    for (const stayed of [Blocks.kept, Blocks.mixed, Blocks.noName])
        assert.ok(oldText.includes(stayed), oldText);
    assert.ok(!oldText.includes(Blocks.moved), oldText);
    assertBothTestFilesPassAlone(repo);
});

test("test_a_describe_block_moves_whole", { timeout: 60000 }, () => {
    const block = `describe("group", () => {\n    // note\n    test("one", () => {\n        expect(get()).toBe(2);\n    });\n});\n`;
    const { repo } = executeMove(`${Blocks.kept}\n// doc of group\n${block}`);
    assert.ok(readTests(repo, "aPart2.test.ts").endsWith(`\n\n// doc of group\n${block}`), readTests(repo, "aPart2.test.ts"));
    assert.ok(!readTests(repo, "a.test.ts").includes("group"));
});

// The old test file stays, even with no test left.
test("test_an_old_test_file_with_no_test_left_still_passes", { timeout: 60000 }, () => {
    const { repo, left } = executeMove(Blocks.moved);
    assert.deepEqual(left, []);
    assert.ok(!readTests(repo, "a.test.ts").includes("test("));
    assertBothTestFilesPassAlone(repo);
});

// test("test_an_old_test_file_with_no_test_left_is_removed",{ timeout: 60000 }, () => {
//     const { repo, left } = executeMove(Blocks.moved);
//     assert.deepEqual(left, []);
//     assert.equal(existsSync(`${repo}/a.test.ts`), false);
//     assert.ok(readTests(repo, "aPart2.test.ts").endsWith(Blocks.moved));
// });

// An empty test file is not made, so the helper or the comment keeps its test.
// test("test_a_test_file_that_would_keep_only_a_helper_or_a_comment_goes_to_a_helper", { timeout: 60000 }, () => {
//     assertTheTestFileGoesToAHelperUnchanged(`function getTwo(): number { return 2; }\n\n${Blocks.moved}`);
//     assertTheTestFileGoesToAHelperUnchanged(`${Blocks.moved}\n// test("old", run);\n`);
// });

test("test_no_test_of_only_moved_names_makes_no_new_file", { timeout: 60000 }, () => {
    const { repo, left } = executeMove(`${Blocks.kept}\n${Blocks.mixed}`);
    assert.deepEqual(left, []);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
    assert.equal(readTests(repo, "a.test.ts"), `${Blocks.header}\n${Blocks.kept}\n${Blocks.mixed}`);
});

test("test_no_test_file_does_nothing", { timeout: 60000 }, () => {
    const repo = createSplitRepo({ "a.ts": "export {};\n", "aPart2.ts": "export function get(): number { return 2; }\n" });
    assert.deepEqual(moveTests(repo, `${repo}/a.ts`, `${repo}/aPart2.ts`, 150), []);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
});

// Each of these makes the moved test depend on the old test file.
test("test_setup_of_the_old_test_file_goes_to_a_helper", { timeout: 60000 }, () => {
    const usesHelper = `test("moved", () => {\n    expect(get()).toBe(getTwo());\n});\n`;
    const usesValue = `test("moved", () => {\n    expect(get()).toBe(TWO);\n});\n`;
    assertTheTestFileGoesToAHelperUnchanged(`function getTwo(): number { return 2; }\n\n${usesHelper}`);
    assertTheTestFileGoesToAHelperUnchanged(`const { TWO } = { TWO: 2 };\n\n${usesValue}`);
    assertTheTestFileGoesToAHelperUnchanged(`beforeEach(() => {});\n\n${Blocks.moved}`);
});

// The header comment would stay behind in a file with no test.
// test("test_a_test_file_with_a_header_comment_keeps_its_last_tests_for_a_helper", { timeout: 60000 }, () => {
//     const text = `#!/usr/bin/env bun\n// Tests of get.\n${Blocks.header}\n${Blocks.moved}`;
//     const { repo, left } = executeMove("", { "a.test.ts": text });
//     assert.deepEqual(left, [`${repo}/a.test.ts`]);
//     assert.equal(readTests(repo, "a.test.ts"), text);
// });

test("test_a_used_new_test_name_goes_to_a_helper",{ timeout: 60000 }, () => {
    const { repo, left } = executeMove(Blocks.moved, { "aPart2.test.ts": "// old\n" });
    assert.deepEqual(left, [`${repo}/a.test.ts`]);
    assert.equal(readTests(repo, "aPart2.test.ts"), "// old\n");
});

test("test_a_long_new_test_file_goes_to_a_helper", { timeout: 60000 }, () => {
    const { repo, left } = executeMove(Blocks.moved, {}, 5);
    assert.deepEqual(left, [`${repo}/aPart2.test.ts`]);
});
