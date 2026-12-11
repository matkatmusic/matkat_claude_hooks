import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readParts } from "./verdictParts.ts";
import { createVerdict, createVerdictFolder, readOnlyPart } from "./verdictTestHelpers.ts";

test("test_a_file_that_is_not_JSON_gives_one_bad_record_and_no_record", () => {
    // Step: the part file name is known, the test is not.
    for (const text of ["[{ broken", "[1] [2]", "[1]\n[2]\n", ""]) {
        const part = readOnlyPart(text);
        assert.deepEqual(part.records, []);
        assert.deepEqual([part.badRecords.length, part.badRecords[0]!.part, part.badRecords[0]!.testname], [1, "proposed-0.json", ""]);
        assert.match(part.badRecords[0]!.reason, /JSON/);
    }
});

test("test_a_file_with_an_unknown_name_is_bad_and_none_of_its_records_is_used", () => {
    // Step: no judge and no proposal stand behind such a file.
    const part = readParts(createVerdictFolder({ "proposed_0.json": [createVerdict("a", "prune")] }).folder)[0]!;
    assert.deepEqual(part.records, []);
    assert.deepEqual([part.badRecords.length, part.badRecords[0]!.part], [1, "proposed_0.json"]);
});

test("test_a_file_that_is_not_an_array_gives_one_bad_record", () => {
    // Step: an object is valid JSON but not a list of records.
    const part = readOnlyPart({ file: "a.test.ts" });
    assert.deepEqual([part.records.length, part.badRecords.length], [0, 1]);
});

test("test_a_record_with_a_missing_field_or_a_wrong_verdict_is_bad_and_the_others_stay", () => {
    // Step: a missing reason, the verdict maybe, and a null entry. The first record is good.
    const noReason = { file: "a.test.ts", testname: "b", verdict: "keep" };
    const maybe = { file: "a.test.ts", testname: "b", verdict: "maybe", reason: "r" };
    const part = readOnlyPart([createVerdict("a", "keep"), noReason, maybe, null]);
    assert.deepEqual(part.records, [createVerdict("a", "keep")]);
    assert.deepEqual([part.badRecords.length, part.badRecords[0]!.testname, part.badRecords[1]!.testname], [3, "b", "b"]);
    assert.match(part.badRecords[0]!.reason, /reason/);
});
