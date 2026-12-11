#!/usr/bin/env bun
// listTestsToMove gives the test blocks that use only moved names.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createSource } from "./splitTestHelper.ts";
import { isSetupNeeded, listTestsToMove } from "./testBlocks.ts";

function assertANameMatchesOnlyAsAWholeWord(): void {
    const source = createSource("test(\"one\", () => { getAll(); });\ntest.skip(\"two\", () => { get(); });\n");
    const [moved, ...others] = listTestsToMove(source, ["get"], []);
    assert.equal(others.length, 0);
    assert.ok(moved.getText().includes("two"));
}

function assertASideEffectImportIsSetup(): void {
    const source = createSource("import \"./setup.ts\";\ntest(\"one\", () => { get(); });\n");
    assert.equal(isSetupNeeded(source, listTestsToMove(source, ["get"], [])), true);
}

function main(): void {
    test("test_a_name_matches_only_as_a_whole_word", assertANameMatchesOnlyAsAWholeWord);
    test("test_a_side_effect_import_is_setup", assertASideEffectImportIsSetup);
}

if (import.meta.main) {
    main();
}
