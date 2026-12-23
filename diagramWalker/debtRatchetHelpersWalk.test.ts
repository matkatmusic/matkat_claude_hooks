import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { executeFixDebtNext, formatFileNamePicks, getSingleBadFileNameFiles } from "./debtRatchetCommandsWalkTestHelpers.ts";
import { executeHelpersWalkStart, getLongFunctionFileWithTestFile, getTwoFilesWithNoTestFiles, listGroupLines } from "./debtRatchetHelpersWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_helpers_run_diagram_has_no_problem_and_no_warning", () => {
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunHelpers.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_helpers_fix_debt_diagram_has_no_problem_and_no_warning", () => {
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtHelpers.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_two_files_with_no_test_files_give_two_groups_for_two_helper_chats", { timeout: 300000 }, () => {
    // Scenario: each file needs its own prompt file, and the files share nothing.
    const repo = createRepoWithFiles(getTwoFilesWithNoTestFiles());
    const firstStop = executeHelpersWalkStart("helpersTwoGroupsWalk", repo, 2);
    assert.equal(firstStop.status, 0, firstStop.stderr);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(listGroupLines(firstStop.stdout).length, 2);
});

test("test_two_files_with_no_test_files_give_one_group_for_one_helper_chat", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles(getTwoFilesWithNoTestFiles());
    const firstStop = executeHelpersWalkStart("helpersOneGroupWalk", repo, 1);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(listGroupLines(firstStop.stdout).length, 1);
});

test("test_two_files_with_no_test_files_give_two_groups_for_four_helper_chats", { timeout: 300000 }, () => {
    // Scenario: fewer groups than helper chats. Some helper chats get no group.
    const repo = createRepoWithFiles(getTwoFilesWithNoTestFiles());
    const firstStop = executeHelpersWalkStart("helpersFewGroupsWalk", repo, 4);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(listGroupLines(firstStop.stdout).length, 2);
});

test("test_a_debt_item_with_no_prompt_file_gives_no_group", { timeout: 300000 }, () => {
    // Scenario: the only debt is a long function that no program can cut. No prompt file is written.
    const repo = createRepoWithFiles(getLongFunctionFileWithTestFile());
    const firstStop = executeHelpersWalkStart("helpersNoGroupWalk", repo, 2);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(listGroupLines(firstStop.stdout).length, 0);
});

test("test_the_helpers_walk_ends_complete_after_the_file_pick", { timeout: 600000 }, () => {
    const repo = createRepoWithFiles(getSingleBadFileNameFiles());
    const firstStop = executeHelpersWalkStart("helpersCompleteWalk", repo, 2);
    const lastStop = executeFixDebtNext("helpersCompleteWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" });
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});
