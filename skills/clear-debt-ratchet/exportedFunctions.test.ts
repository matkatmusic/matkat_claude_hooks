// The source facts list each exported function that the file declares.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getSourceWithEachKindOfExport, getTracedSourceFacts } from "./exportedFunctionsTestHelpers.ts";

test("test_each_kind_of_export_is_listed", () => {
    const facts = getTracedSourceFacts(getSourceWithEachKindOfExport(), { "b.ts": "export function other() {}\nexport function more() {}\n" });
    assert.deepEqual([...facts.exportedNames].sort(), ["Box.make", "Box.open", "first", "renamed", "second", "third", "tools.cut", "tools.glue"]);
    assert.deepEqual(facts.untestable, []);
});

test("test_a_file_with_no_export_lists_nothing", () => {
    assert.deepEqual(getTracedSourceFacts("const a = 1;\n").exportedNames, []);
});
