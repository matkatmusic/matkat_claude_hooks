import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { writeFileSync } from "node:fs";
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

function executeProgram(repo: string, failingTests: { file: string; name: string }[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [`${import.meta.dirname}/recordFailingTests.ts`, JSON.stringify(failingTests)], { cwd: repo, encoding: "utf8" });
}

function assertProgramPrintsOneJsonObject(): void {
    // Run the program in a repo with one failing test whose name holds a space.
    const repo = createFolder();
    writeFileSync(`${repo}/a.test.ts`, "\n");
    const run = executeProgram(repo, [{ file: `${repo}/a.test.ts`, name: "a test" }]);
    assert.equal(run.status, 0, run.stderr);
    // The object holds the names, and the groups of chunks of test repair jobs.
    const expectedJob = { sourcePath: `${repo}/a.test.ts`, testNames: ["a test"], fileSet: [`${repo}/a.test.ts`] };
    assert.deepEqual(JSON.parse(run.stdout), { isSameAsLastRun: false, failingTests: ["a test"], groups: [[{ jobs: [expectedJob], fileSet: [`${repo}/a.test.ts`] }]] });
}

function assertAPathNotOnDiskStopsTheProgramBeforeItStoresAnything(): void {
    // The test file does not exist.
    const repo = createFolder();
    const run = executeProgram(repo, [{ file: `${repo}/none.test.ts`, name: "red" }]);
    // The program fails, and the state file holds no failing tests.
    assert.notEqual(run.status, 0);
    assert.equal(readLapState(repo).lastFailingTests, undefined);
}

function main(): void {
    test("test_first_run_is_not_the_same_and_stores_the_names", assertFirstRunIsNotTheSameAndStoresTheNames);
    test("test_same_names_in_another_order_are_the_same", assertSameNamesInAnotherOrderAreTheSame);
    test("test_other_names_are_not_the_same", assertOtherNamesAreNotTheSame);
    test("test_program_prints_one_json_object", assertProgramPrintsOneJsonObject);
    test("test_a_path_not_on_disk_stops_the_program_before_it_stores_anything", assertAPathNotOnDiskStopsTheProgramBeforeItStoresAnything);
}

if (import.meta.main) {
    main();
}
