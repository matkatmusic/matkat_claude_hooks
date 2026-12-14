// Two tests with one name go to the rest phase, and the helper learns the repair.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addSameNameDebts } from "../../debt-ratchet/debtRatchetSameName.ts";
import { createFileDebt } from "../../debt-ratchet/debtRatchetSameNameTestHelpers.ts";
import { createRepo } from "../prune-tests/tempRepoTestHelpers.ts";
import { createOneTestFileText } from "../prune-tests/sameNameTestHelpers.ts";
// import { DebtPhase, selectDebtPhase } from "./debtPhases.ts";
import { formatOutsideFileLines } from "./formatExportedValueSection.ts";
// import { collectLapFacts } from "./startLapLaunch.ts";
// import { sortDebtFixes } from "./orderDebtFixes.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

// The sketch has no phases: selectDebtBlock.ts picks the box from the debt kinds.
// test("test_a_same_name_entry_of_the_full_scan_lands_in_the_rest_phase", () => {
//     const repoRoot = createRepo({ "a.test.ts": createOneTestFileText("1"), "b.test.ts": createOneTestFileText("2") });
//     const files = [`${repoRoot}/a.test.ts`, `${repoRoot}/b.test.ts`];
//     const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
//     addSameNameDebts(repoRoot, files, debts);
//     const detail = { eslintLines: debts[1].lines, eslintMessages: debts[1].eslintMessages, longCommentLines: [], lineCount: 4, missingTest: false };
//     const log = { files: { [files[1]]: 1 }, total: 1, details: { [files[1]]: detail } };
//     const { splitFiles, fixFiles } = sortDebtFixes(log, 150);
//     const facts = collectLapFacts(repoRoot, log, splitFiles, fixFiles, []);
//     assert.equal(selectDebtPhase(facts, splitFiles), DebtPhase.Rest);
// });

test("test_only_a_same_name_entry_adds_its_repair_line", () => {
    const repoRoot = createRepo({ "a.test.ts": createOneTestFileText("1"), "b.test.ts": createOneTestFileText("2") });
    const files = [`${repoRoot}/a.test.ts`, `${repoRoot}/b.test.ts`];
    const debts = [createFileDebt(files[0]), createFileDebt(files[1])];
    addSameNameDebts(repoRoot, files, debts);
    const facts = { sourcePath: files[1], eslintMessages: debts[1].eslintMessages, exportedFunctionsToName: [], flaggedExportedValueNames: [] };
    const otherFacts = { ...facts, eslintMessages: [{ line: 1, column: 1, message: "Unexpected any." }] };
    assert.equal(formatOutsideFileLines(facts as unknown as FixFacts).length, 1);
    assert.equal(formatOutsideFileLines(otherFacts as unknown as FixFacts).length, 0);
});
