import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readLapState } from "./lapState.ts";
import { storeFailingTests } from "./recordFailingTests.ts";
import { createFolder } from "./skillBodyTestHelper.ts";

function assertFirstRunIsNotTheSameAndStoresTheNames(): void {
    // No run before this one.
    const repo = createFolder();
    assert.deepEqual(storeFailingTests(repo, ["b", "a"]), { isSameAsLastRun: false, failingTests: ["a", "b"] });
    // The sorted names are in the state file.
    assert.deepEqual(readLapState(repo).lastFailingTests, ["a", "b"]);
}

function assertSameNamesInAnotherOrderAreTheSame(): void {
    const repo = createFolder();
    storeFailingTests(repo, ["b", "a"]);
    assert.equal(storeFailingTests(repo, ["a", "b"]).isSameAsLastRun, true);
}

function assertOtherNamesAreNotTheSame(): void {
    const repo = createFolder();
    storeFailingTests(repo, ["a"]);
    assert.equal(storeFailingTests(repo, ["b"]).isSameAsLastRun, false);
}

function assertProgramPrintsOneJsonObject(): void {
    // Run the program in a repo with a test name that holds a space.
    const repo = createFolder();
    const run = spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, "a test"], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout), { isSameAsLastRun: false, failingTests: ["a test"] });
}

function main(): void {
    test("test_first_run_is_not_the_same_and_stores_the_names", assertFirstRunIsNotTheSameAndStoresTheNames);
    test("test_same_names_in_another_order_are_the_same", assertSameNamesInAnotherOrderAreTheSame);
    test("test_other_names_are_not_the_same", assertOtherNamesAreNotTheSame);
    test("test_program_prints_one_json_object", assertProgramPrintsOneJsonObject);
}

if (import.meta.main) {
    main();
}
