import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeReadOnlyReport } from "./debtRatchetSameNameTestHelpers.ts";
import { DefinitionLanguage, listDefinitionsOfName } from "./debtSameFunctionName.ts";
import { buildSameNameEntry, createTwinRepo, formatException, listTwinEntries } from "./debtSameFunctionNameTestHelpers.ts";

test("test_two_listed_definitions_get_no_line", () => {
    const exceptions = formatException([{ file: "a.ts", line: 1 }, { file: "b.ts", line: 1 }]);
    assert.deepEqual(listTwinEntries(["a.ts", "b.ts"], exceptions), []);
});

test("test_one_unlisted_definition_alone_gets_no_line", () => {
    assert.deepEqual(listTwinEntries(["a.ts", "b.ts"], formatException([{ file: "a.ts", line: 1 }])), []);
});

test("test_two_unlisted_definitions_still_get_a_line_each", () => {
    const entries = listTwinEntries(["a.ts", "b.ts", "c.ts"], formatException([{ file: "a.ts", line: 1 }]));
    assert.deepEqual(entries, [buildSameNameEntry("b.ts:1", "getValue", "c.ts:1"), buildSameNameEntry("c.ts:1", "getValue", "b.ts:1")]);
});

test("test_a_location_listed_two_times_counts_as_one", () => {
    const exceptions = formatException([{ file: "a.ts", line: 1 }, { file: "a.ts", line: 1 }]);
    assert.equal(listTwinEntries(["a.ts", "b.ts", "c.ts"], exceptions).length, 2);
});

test("test_an_empty_list_excepts_nothing", () => {
    assert.equal(listTwinEntries(["a.ts", "b.ts"], "[]").length, 2);
});

test("test_an_entry_of_another_line_excepts_nothing", () => {
    assert.equal(listTwinEntries(["a.ts", "b.ts"], formatException([{ file: "a.ts", line: 2 }])).length, 2);
});

test("test_a_file_that_is_not_a_list_of_entries_throws", () => {
    for (const text of ["{}", "[{\"functionName\":\"getValue\"}]", "[{\"functionName\":\"getValue\",\"locations\":[{\"file\":\"a.ts\",\"line\":\"1\"}]}]"])
        assert.throws(listTwinEntries.bind(null, ["a.ts"], text), /twinExceptions\.json/);
});

test("test_listDefinitionsOfName_leaves_out_a_listed_definition", () => {
    const repoRoot = createTwinRepo(["a.ts", "b.ts"], formatException([{ file: "a.ts", line: 1 }]));
    assert.deepEqual(listDefinitionsOfName(repoRoot, "getValue", DefinitionLanguage.TypeScript), [{ file: `${repoRoot}/b.ts`, line: 1 }]);
});

test("test_the_full_report_lists_a_stale_line_and_a_gone_file", () => {
    const exceptions = formatException([{ file: "nameOne.ts", line: 9 }, { file: "gone.ts", line: 1 }]);
    const output = executeReadOnlyReport(createTwinRepo(["nameOne.ts"], exceptions));
    assert.ok(output.includes("twinExceptions.json: lines 1,1"), output);
});

test("test_the_full_report_lists_no_stale_line_for_a_true_entry", () => {
    const output = executeReadOnlyReport(createTwinRepo(["nameOne.ts"], formatException([{ file: "nameOne.ts", line: 1 }])));
    assert.ok(!output.includes("twinExceptions.json: lines"), output);
});
