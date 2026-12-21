import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import { buildLongTypeScriptFileText, executeCommandFromDiagramsFolder, executeNamePicks, listRepoFileNames, readCommandOutput, readRepoFileText, type NamePicksOutput, type SplitCommandOutput } from "./applyCommandsTestHelpers.ts";

function createRepoAfterSplit(): string {
    const repo = createRepo({ "a.ts": buildLongTypeScriptFileText() });
    readCommandOutput<SplitCommandOutput>(executeCommandFromDiagramsFolder("applyFileSplit.ts", [repo, join(repo, "a.ts")]));
    return repo;
}

test("test_a_function_pick_for_a_function_that_the_split_moved_out_of_the_file_is_listed_as_refused", { timeout: 120000 }, () => {
    // Make a repo with a long file and split it: getValue4 moves to aPart3.ts.
    const repo = createRepoAfterSplit();
    // Run the pick command with a function pick for getValue4 in a.ts.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [{ path: join(repo, "a.ts"), oldName: "getValue4", newName: "getFourthValue" }], []));
    // The pick is listed as refused, and aPart3.ts keeps the old name.
    assert.equal(output.refusedFunctionPicks.length, 1);
    assert.equal(readRepoFileText(repo, "aPart3.ts").includes("export function getValue4()"), true);
});

test("test_a_function_pick_for_the_new_file_of_the_split_renames_the_function", { timeout: 120000 }, () => {
    // Make a repo with a long file and split it: getValue4 moves to aPart3.ts.
    const repo = createRepoAfterSplit();
    // Run the pick command with a function pick for getValue4 in aPart3.ts.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [{ path: join(repo, "aPart3.ts"), oldName: "getValue4", newName: "getFourthValue" }], []));
    // The function has the new name, and nothing is refused.
    assert.equal(readRepoFileText(repo, "aPart3.ts").includes("export function getFourthValue()"), true);
    assert.deepEqual(output.refusedFunctionPicks, []);
});

test("test_a_file_pick_for_a_file_that_the_split_just_made_renames_the_file", { timeout: 120000 }, () => {
    // Make a repo with a long file and split it: the new files are aPart2.ts and aPart3.ts.
    const repo = createRepoAfterSplit();
    // Run the pick command with a file pick for aPart2.ts.
    const output = readCommandOutput<NamePicksOutput>(executeNamePicks(repo, [], [{ path: join(repo, "aPart2.ts"), newStem: "secondPart" }]));
    // The new file has the new name, and nothing is refused.
    assert.deepEqual(listRepoFileNames(repo), ["a.ts", "aPart3.ts", "secondPart.ts"]);
    assert.deepEqual(output.refusedFileNamePicks, []);
});
