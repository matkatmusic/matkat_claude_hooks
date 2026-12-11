import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { readVerdicts } from "./readVerdicts.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";
import { createVerdict, createVerdictFolder, formatVerdicts, listBadTests, readFolder } from "./verdictTestHelpers.ts";

test("test_a_verdict_file_replaces_the_proposed_record", () => {
    // Step: the judge says keep for a proposed prune.
    const read = readFolder({ "proposed-0.json": [createVerdict("a", "prune")], "verdict-0.json": [createVerdict("a", "keep", "judge")] });
    assert.deepEqual(formatVerdicts(read.records), ["a keep judge"]);
});

test("test_a_prune_that_only_the_proposal_holds_has_no_final_verdict", () => {
    // Step: no judge saw a. The keep record of the proposal stays.
    const read = readFolder({ "proposed-0.json": [createVerdict("a", "prune"), createVerdict("b", "keep")] });
    assert.deepEqual(formatVerdicts(read.records), ["b keep r"]);
    assert.deepEqual(formatVerdicts(read.unjudged), ["a prune r"]);
});

test("test_duplicate_records_are_used_as_they_are", () => {
    // Step: a program found the copy, so no proposal and no judge is needed.
    const read = readFolder({ "duplicates.json": [createVerdict("a", "prune")] });
    assert.deepEqual(formatVerdicts(read.records), ["a prune r"]);
    assert.deepEqual(read.badRecords, []);
});

test("test_one_file_path_gives_the_records_of_the_file", () => {
    // Step: no chunk list, and the name of the file adds no pairing rule.
    for (const name of ["checked.json", "verdict-0.json"]) {
        const repoRoot = createRepo({ "a.test.ts": "test('a', () => one());\n", [name]: JSON.stringify([createVerdict("a", "prune")]) });
        const read = readVerdicts(repoRoot, `${repoRoot}/${name}`);
        assert.deepEqual([formatVerdicts(read.records), read.badRecords], [["a prune r"], []]);
    }
});

test("test_one_file_lists_a_wrong_title_path_or_verdict_as_a_bad_record", () => {
    // Step: the good record of a stays.
    const records = [createVerdict("a", "prune"), createVerdict("zz", "prune"), { ...createVerdict("a", "prune"), file: "nope.test.ts" }, { ...createVerdict("a", "prune"), verdict: "drop" }];
    const repoRoot = createRepo({ "a.test.ts": "test('a', () => one());\n", "checked.json": JSON.stringify(records) });
    const read = readVerdicts(repoRoot, `${repoRoot}/checked.json`);
    assert.deepEqual(formatVerdicts(read.records), ["a prune r"]);
    assert.deepEqual(listBadTests(read), ["checked.json a.test.ts a", "checked.json a.test.ts zz", "checked.json nope.test.ts a"]);
});

test("test_a_title_or_a_path_that_does_not_exist_is_a_bad_record", () => {
    // Step: a wrong title and a wrong path. The good record of b stays.
    const wrongPath = { ...createVerdict("a", "keep"), file: "nope.test.ts" };
    const read = readFolder({ "proposed-0.json": [createVerdict("zz", "keep"), wrongPath, createVerdict("b", "keep")] });
    assert.deepEqual(formatVerdicts(read.records), ["b keep r"]);
    assert.deepEqual(listBadTests(read), ["proposed-0.json a.test.ts zz", "proposed-0.json nope.test.ts a"]);
});

test("test_a_judge_record_that_the_proposal_did_not_prune_is_bad", () => {
    // Step: a is proposed. The judge writes b, so b is not pruned and a has no final verdict.
    const read = readFolder({ "proposed-0.json": [createVerdict("a", "prune"), createVerdict("b", "keep")], "verdict-0.json": [createVerdict("b", "prune")] });
    assert.deepEqual(formatVerdicts(read.records), ["b keep r"]);
    assert.deepEqual(listBadTests(read), ["verdict-0.json a.test.ts b"]);
    assert.deepEqual(formatVerdicts(read.unjudged), ["a prune r"]);
});

test("test_a_judge_file_whose_proposed_file_is_missing_or_broken_is_not_used", () => {
    // Step: with no proposal, no prune is proven.
    for (const parts of [{}, { "proposed-0.json": "[{ broken" }]) {
        const read = readFolder({ ...parts, "verdict-0.json": [createVerdict("a", "prune")] });
        assert.deepEqual(read.records, []);
        assert.ok(listBadTests(read).includes("verdict-0.json a.test.ts a"));
    }
});

test("test_a_chunk_test_with_no_record_in_its_proposed_file_has_no_answer", () => {
    // Step: b is not in the proposed file. With no file, both tests have no answer.
    assert.deepEqual(readFolder({ "proposed-0.json": [createVerdict("a", "keep")] }).unanswered, [{ file: "a.test.ts", testname: "b" }]);
    assert.equal(readFolder({}).unanswered.length, 2);
});

test("test_a_record_of_a_test_that_was_turned_off_is_skipped_only_with_the_applied_list", () => {
    // Step: gone is not in the file. It is bad until applied.json proves that the run turned it off.
    const { repoRoot, folder } = createVerdictFolder({ "duplicates.json": [createVerdict("gone", "prune")] });
    assert.equal(readVerdicts(repoRoot, folder).badRecords.length, 1);
    writeFileSync(`${repoRoot}/applied.json`, JSON.stringify([createVerdict("gone", "prune")]));
    const read = readVerdicts(repoRoot, folder);
    assert.deepEqual([read.records, read.badRecords], [[], []]);
});

test("test_a_folder_with_no_chunk_list_throws", () => {
    // Step: a program fault still stops the run.
    const { repoRoot } = createVerdictFolder({ "duplicates.json": [] });
    assert.throws(readVerdicts.bind(null, repoRoot, repoRoot), /chunks\.json/);
});
