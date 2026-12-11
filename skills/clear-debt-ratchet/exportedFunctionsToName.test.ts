// The fix facts hold the exported functions of one file that need a new name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
import { collectFactsOfA, createRepo, listAllowedFileLines } from "./exportedFunctionsToNameTestHelpers.ts";

test("test_fix_facts_hold_the_exported_functions_that_need_a_name", () => {
    // One entry has the absolute path, one the path from the repo root, and one names another file.
    const repo = createRepo();
    const entries = [{ path: `${repo}/a.ts`, functionName: "thing" }, { path: "a.ts", functionName: "other" }, { path: `${repo}/b.ts`, functionName: "elsewhere" }];
    const facts = collectFactsOfA(repo, entries);
    // The facts hold the two functions of this file.
    assert.deepEqual(facts.exportedFunctionsToName, ["thing", "other"]);
    // Both names reach the prompt, and the name of the other file does not.
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes("thing, other"));
    assert.equal(prompt.includes("elsewhere"), false);
});

test("test_fix_facts_of_a_file_without_rename_entries_hold_none", () => {
    // The only entry names another file.
    const repo = createRepo();
    const facts = collectFactsOfA(repo, [{ path: `${repo}/b.ts`, functionName: "elsewhere" }]);
    // The facts hold no function.
    assert.deepEqual(facts.exportedFunctionsToName, []);
});

test("test_a_flagged_exported_function_is_not_in_the_ban_list", () => {
    // Setup: the file exports two functions, and the debt flags the name of one.
    const repo = createRepo();
    const facts = collectFactsOfA(repo, [{ path: `${repo}/a.ts`, functionName: "thing" }]);
    // Verification: only the function with no debt stays in the ban list.
    assert.deepEqual(facts.exportedNames, ["getKept"]);
});

test("test_a_flagged_exported_function_opens_the_file_list", () => {
    const repo = createRepo();
    // Setup: the same file with no flagged name, then with one.
    const closedList = listAllowedFileLines(collectFactsOfA(repo, []));
    const openList = listAllowedFileLines(collectFactsOfA(repo, [{ path: `${repo}/a.ts`, functionName: "thing" }]));
    // Verification: the flagged name adds one entry to the list of files.
    assert.equal(openList.length - closedList.length, 1);
});
