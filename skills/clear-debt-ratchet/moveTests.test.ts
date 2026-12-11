#!/usr/bin/env bun
// moveTests moves the tests of the moved functions to the test file of the new file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { moveTests } from "./moveTests.ts";
import { createSplitRepo } from "./splitTestHelper.ts";

class Blocks {
    private constructor() {}
    public static readonly header = `import { expect, test } from "bun:test";\nimport { getAll } from "./a.ts";\nimport { get } from "./aPart2.ts";\n`;
    public static readonly moved = `test("moved", () => {\n    expect(get()).toBe(2);\n});\n`;
    public static readonly kept = `test("kept", () => {\n    expect(getAll()).toBe(1);\n});\n`;
    public static readonly mixed = `test("mixed", () => {\n    expect(get() - getAll()).toBe(1);\n});\n`;
    public static readonly noName = `test("none", () => {\n    expect(1).toBe(1);\n});\n`;
}

// a.ts keeps getAll, the cut moved get to aPart2.ts.
function executeMove(testBody: string, extraFiles: Record<string, string> = {}, maxFileLines = 150) {
    const files = { "a.ts": "export function getAll(): number { return 1; }\n", "aPart2.ts": "export function get(): number { return 2; }\n" };
    const repo = createSplitRepo({ ...files, "a.test.ts": `${Blocks.header}\n${testBody}`, ...extraFiles });
    return { repo, left: moveTests(repo, `${repo}/a.ts`, `${repo}/aPart2.ts`, maxFileLines) };
}

function readTests(repo: string, name: string): string {
    return readFileSync(`${repo}/${name}`, "utf8");
}

function assertATestFilePassesAlone(repo: string, name: string): void {
    const run = spawnSync("bun", ["test", `${repo}/${name}`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
}

function assertBothTestFilesPassAlone(repo: string): void {
    assertATestFilePassesAlone(repo, "a.test.ts");
    assertATestFilePassesAlone(repo, "aPart2.test.ts");
}

// get is not a part of getAll, so the test of getAll stays.
function assertOnlyTheTestsOfMovedNamesMove(): void {
    const { repo, left } = executeMove(`${Blocks.kept}\n${Blocks.moved}\n${Blocks.mixed}\n${Blocks.noName}`);
    assert.deepEqual(left, []);
    assert.equal(readTests(repo, "aPart2.test.ts"), `import { test, expect } from "bun:test";\nimport { get } from "./aPart2.ts";\n\n${Blocks.moved}`);
    const oldText = readTests(repo, "a.test.ts");
    for (const stayed of [Blocks.kept, Blocks.mixed, Blocks.noName])
        assert.ok(oldText.includes(stayed), oldText);
    assert.ok(!oldText.includes(Blocks.moved), oldText);
    assertBothTestFilesPassAlone(repo);
}

function assertADescribeBlockMovesWhole(): void {
    const block = `describe("group", () => {\n    // note\n    test("one", () => {\n        expect(get()).toBe(2);\n    });\n});\n`;
    const { repo } = executeMove(`${Blocks.kept}\n// doc of group\n${block}`);
    assert.ok(readTests(repo, "aPart2.test.ts").endsWith(`\n\n// doc of group\n${block}`), readTests(repo, "aPart2.test.ts"));
    assert.ok(!readTests(repo, "a.test.ts").includes("group"));
}

function assertAnOldTestFileWithNoTestLeftStillPasses(): void {
    const { repo, left } = executeMove(Blocks.moved);
    assert.deepEqual(left, []);
    assert.ok(!readTests(repo, "a.test.ts").includes("test("));
    assertBothTestFilesPassAlone(repo);
}

function assertNoTestOfOnlyMovedNamesMakesNoNewFile(): void {
    const { repo, left } = executeMove(`${Blocks.kept}\n${Blocks.mixed}`);
    assert.deepEqual(left, []);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
    assert.equal(readTests(repo, "a.test.ts"), `${Blocks.header}\n${Blocks.kept}\n${Blocks.mixed}`);
}

function assertNoTestFileDoesNothing(): void {
    const repo = createSplitRepo({ "a.ts": "export {};\n", "aPart2.ts": "export function get(): number { return 2; }\n" });
    assert.deepEqual(moveTests(repo, `${repo}/a.ts`, `${repo}/aPart2.ts`, 150), []);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
}

function assertTheTestFileGoesToAHelperUnchanged(body: string): void {
    const { repo, left } = executeMove(body);
    assert.deepEqual(left, [`${repo}/a.test.ts`], body);
    assert.equal(readTests(repo, "a.test.ts"), `${Blocks.header}\n${body}`);
    assert.equal(existsSync(`${repo}/aPart2.test.ts`), false);
}

// Each of these makes the moved test depend on the old test file.
function assertSetupOfTheOldTestFileGoesToAHelper(): void {
    const usesHelper = `test("moved", () => {\n    expect(get()).toBe(getTwo());\n});\n`;
    const usesValue = `test("moved", () => {\n    expect(get()).toBe(TWO);\n});\n`;
    assertTheTestFileGoesToAHelperUnchanged(`function getTwo(): number { return 2; }\n\n${usesHelper}`);
    assertTheTestFileGoesToAHelperUnchanged(`const { TWO } = { TWO: 2 };\n\n${usesValue}`);
    assertTheTestFileGoesToAHelperUnchanged(`beforeEach(() => {});\n\n${Blocks.moved}`);
}

function assertAUsedNewTestNameGoesToAHelper(): void {
    const { repo, left } = executeMove(Blocks.moved, { "aPart2.test.ts": "// old\n" });
    assert.deepEqual(left, [`${repo}/a.test.ts`]);
    assert.equal(readTests(repo, "aPart2.test.ts"), "// old\n");
}

function assertALongNewTestFileGoesToAHelper(): void {
    const { repo, left } = executeMove(Blocks.moved, {}, 5);
    assert.deepEqual(left, [`${repo}/aPart2.test.ts`]);
}

function main(): void {
    test("test_only_the_tests_of_moved_names_move", { timeout: 60000 }, assertOnlyTheTestsOfMovedNamesMove);
    test("test_a_describe_block_moves_whole", { timeout: 60000 }, assertADescribeBlockMovesWhole);
    test("test_an_old_test_file_with_no_test_left_still_passes", { timeout: 60000 }, assertAnOldTestFileWithNoTestLeftStillPasses);
    test("test_no_test_of_only_moved_names_makes_no_new_file", { timeout: 60000 }, assertNoTestOfOnlyMovedNamesMakesNoNewFile);
    test("test_no_test_file_does_nothing", { timeout: 60000 }, assertNoTestFileDoesNothing);
    test("test_setup_of_the_old_test_file_goes_to_a_helper", { timeout: 60000 }, assertSetupOfTheOldTestFileGoesToAHelper);
    test("test_a_used_new_test_name_goes_to_a_helper", { timeout: 60000 }, assertAUsedNewTestNameGoesToAHelper);
    test("test_a_long_new_test_file_goes_to_a_helper", { timeout: 60000 }, assertALongNewTestFileGoesToAHelper);
}

if (import.meta.main) {
    main();
}
