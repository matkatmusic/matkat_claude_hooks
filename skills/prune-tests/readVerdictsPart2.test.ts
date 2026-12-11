import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { test } from "node:test";
import { readVerdicts } from "./readVerdictsPart2.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";
import { createVerdict, formatVerdicts, listBadTests, createVerdictFolder } from "./verdictTestHelpers.ts";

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
