import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { getTestSnapshotPath } from "./lapState.ts";
import { listTestLosses } from "./testLosses.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";
import { createGuardRepo } from "./testGuardTestHelpers.ts";

test("test_a_skipped_test_is_listed_as_a_loss", () => {
    // a snapshot of a repo with one test, then the test is skipped
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    writeFileSync(testPath, `test.skip("a", run);\n`);
    const losses = listTestLosses(repo, getTestSnapshotPath(repo));
    assert.equal(losses.length, 1);
    assert.equal(losses[0].filePath, testPath);
});

test("test_a_test_moved_to_another_file_is_no_loss", () => {
    // the test leaves its file and lands in a second file
    const { repo, testPath, newPath } = createGuardRepo();
    writeTestSnapshot(repo);
    writeFileSync(testPath, "");
    writeFileSync(newPath, `test("a", run);\n`);
    assert.deepEqual(listTestLosses(repo, getTestSnapshotPath(repo)), []);
});

test("test_a_removed_test_is_listed_and_the_file_keeps_its_new_text", () => {
    // one of two tests is removed
    const { repo, testPath } = createGuardRepo();
    writeFileSync(testPath, `test("a", run);\ntest("b", run);\n`);
    writeTestSnapshot(repo);
    writeFileSync(testPath, `test("a", run);\n`);
    assert.equal(listTestLosses(repo, getTestSnapshotPath(repo)).length, 1);
    assert.equal(readFileSync(testPath, "utf8"), `test("a", run);\n`);
});

test("test_a_turned_on_test_is_no_loss", () => {
    // a commented-out test is turned on
    const { repo, testPath } = createGuardRepo();
    writeFileSync(testPath, `// test("old", run);\n`);
    writeTestSnapshot(repo);
    writeFileSync(testPath, `test("old", run);\n`);
    assert.deepEqual(listTestLosses(repo, getTestSnapshotPath(repo)), []);
});

test("test_no_snapshot_gives_no_loss", () => {
    // the snapshot path does not exist
    const { repo } = createGuardRepo();
    assert.deepEqual(listTestLosses(repo, getTestSnapshotPath(repo)), []);
});
