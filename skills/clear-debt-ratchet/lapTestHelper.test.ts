import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

// function assertChangesReplaceTheDefaultFacts(): void {
//     // The given field wins and the others keep their default.
//     const facts = buildLapFacts({ total: 9 });
//     assert.equal(facts.total, 9);
//     assert.deepEqual(facts.splitFiles, []);
// }

// function assertChangesReplaceTheEmptyState(): void {
//     // The given field wins and the others are those of an empty state.
//     const state = buildLapState({ lapCount: 3 });
//     assert.equal(state.lapCount, 3);
//     assert.deepEqual(state.loadableFiles, []);
// }

function main(): void {
//     test("test_changes_replace_the_default_facts", assertChangesReplaceTheDefaultFacts);
//     test("test_changes_replace_the_empty_state", assertChangesReplaceTheEmptyState);
}

if (import.meta.main) {
    main();
}
