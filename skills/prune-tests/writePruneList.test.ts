import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createNestedRepo, createSharedRepo, executePrunePrograms, listPrunedRanges, writeSharedPruneList } from "./pruneTestHelpers.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";
import { createVerdict } from "./verdictTestHelpers.ts";

test("test_one_pruned_test_gives_the_call_range_and_the_function_range", () => {
    // Step: no other call names the function.
    const ranges = writeSharedPruneList([createVerdict("c", "prune")]);
    assert.deepEqual(ranges, ["c 7-7:test('c', checkOwn); 3-4:function checkOwn() {"]);
});

test("test_a_function_that_a_live_test_also_uses_stays", () => {
    // Step: b is still on, so only the call of a is listed.
    const ranges = writeSharedPruneList([createVerdict("a", "prune")]);
    assert.deepEqual(ranges, ["a 5-5:test('a', checkShared);"]);
});

test("test_a_shared_function_of_two_pruned_tests_is_listed_one_time", () => {
    // Step: both calls go, the function goes with the first record.
    const ranges = writeSharedPruneList([createVerdict("a", "prune"), createVerdict("b", "prune")]);
    assert.deepEqual(ranges, ["a 5-5:test('a', checkShared); 1-2:function checkShared() {", "b 6-6:test('b', checkShared);"]);
});

test("test_the_same_verdict_two_times_gives_one_record", () => {
    // Step: two equal ranges would overlap.
    const ranges = writeSharedPruneList([createVerdict("a", "prune"), createVerdict("a", "prune")]);
    assert.equal(ranges.length, 1);
});

test("test_keep_records_give_no_prune_record", () => {
    // Step: nothing is turned off for a keep.
    assert.deepEqual(writeSharedPruneList([createVerdict("a", "keep")]), []);
});

// Turned off: a bad record is listed and the run goes on.
// test("test_an_unknown_testname_throws", () => {
//     // Step: the error names the test, and no list is written.
//     assert.throws(writeSharedPruneList.bind(null, [createVerdict("zz", "prune")]), /a\.test\.ts.*zz/);
// });

test("test_bad_records_are_printed_and_saved_with_their_part_file_and_the_good_ones_are_pruned", () => {
    // Step: zz is in no test. c is a good prune. a and b got no proposal answer.
    const repoRoot = createSharedRepo({ "proposed-0.json": [createVerdict("c", "prune"), createVerdict("zz", "keep")], "verdict-0.json": [createVerdict("c", "prune")] });
    const program = `${import.meta.dirname}/writePruneList.ts`;
    const run = spawnSync("bun", [program, ".", "../prune-list.json"], { cwd: `${repoRoot}/verdicts`, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const notUsed = readFileSync(`${repoRoot}/not-used.txt`, "utf8");
    // Step: the print holds the counts, the bad records and the path. The test names go to the file only.
    assert.match(run.stdout, /^proposed-0\.json \| a\.test\.ts \| zz \| /m);
    assert.match(run.stdout, /^2 tests have no answer from the agent$/m);
    assert.match(run.stdout, /^Full lists: \/.*not-used\.txt$/m);
    assert.doesNotMatch(run.stdout, /^a\.test\.ts \| [ab]$/m);
    assert.match(notUsed, /^proposed-0\.json \| a\.test\.ts \| zz \| /m);
    assert.match(notUsed, /^a\.test\.ts \| a$/m);
    assert.match(notUsed, /^a\.test\.ts \| b$/m);
    assert.deepEqual(listPrunedRanges(JSON.parse(readFileSync(`${repoRoot}/prune-list.json`, "utf8"))).length, 1);
});

test("test_the_program_finds_the_repo_root_from_the_current_folder", () => {
    // Step: the verdict of the judge wins over the proposal, and the list holds the judged test.
    const repoRoot = createSharedRepo({ "proposed-0.json": [createVerdict("a", "prune"), createVerdict("c", "prune")], "verdict-0.json": [createVerdict("c", "prune")] });
    const program = `${import.meta.dirname}/writePruneList.ts`;
    const run = spawnSync("bun", [program, ".", "../prune-list.json"], { cwd: `${repoRoot}/verdicts`, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const ranges = listPrunedRanges(JSON.parse(readFileSync(`${repoRoot}/prune-list.json`, "utf8")));
    assert.deepEqual(ranges, ["c 7-7:test('c', checkOwn); 3-4:function checkOwn() {"]);
});

test("test_a_proposed_prune_with_no_judge_verdict_is_listed_in_not_used", () => {
    // Step: a has no judge verdict, c has one. Only a is listed.
    const repoRoot = createSharedRepo({ "proposed-0.json": [createVerdict("a", "prune"), createVerdict("b", "keep"), createVerdict("c", "prune")], "verdict-0.json": [createVerdict("c", "prune")] });
    const program = `${import.meta.dirname}/writePruneList.ts`;
    const run = spawnSync("bun", [program, ".", "../prune-list.json"], { cwd: `${repoRoot}/verdicts`, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^1 /);
    const notUsed = readFileSync(`${repoRoot}/not-used.txt`, "utf8");
    assert.match(notUsed, /^a\.test\.ts \| a$/m);
    assert.doesNotMatch(notUsed, /a\.test\.ts \| [bc]$/m);
});

test("test_one_checked_file_gives_a_prune_list_and_the_bad_records_next_to_it", () => {
    // Step: no chunk list is next to the file. zz is in no test.
    const repoRoot = createRepo({ "a.test.ts": "test('a', () => one());\n", "audit/checked.json": JSON.stringify([createVerdict("a", "prune"), createVerdict("zz", "prune")]), "out/keep": "" });
    const program = `${import.meta.dirname}/writePruneList.ts`;
    const run = spawnSync("bun", [program, "audit/checked.json", "out/prune-list.json"], { cwd: repoRoot, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^checked\.json \| a\.test\.ts \| zz \| /m);
    assert.match(readFileSync(`${repoRoot}/out/not-used.txt`, "utf8"), /^1 bad records$/m);
    assert.equal(listPrunedRanges(JSON.parse(readFileSync(`${repoRoot}/out/prune-list.json`, "utf8"))).length, 1);
});

test("test_a_path_into_a_nested_repo_is_listed_and_turned_off", () => {
    // Step: paths stay relative to the outer repo root, as for a submodule folder.
    assert.equal(executePrunePrograms(createNestedRepo()), "// test('a', () => {});\n");
});

// Turned off: it checked only the number of arguments.
// test("test_the_writer_is_a_function_of_three_paths", () => {
//     // Step: the skill can call it without a program start.
//     assert.equal(writePruneList.length, 3);
// });
