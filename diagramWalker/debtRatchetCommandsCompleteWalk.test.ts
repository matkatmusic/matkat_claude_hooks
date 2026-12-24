import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks, formatFunctionNamePicks, getOneItemOfEachKindFiles, getSingleBadFileNameFiles, writeRepoTestFile } from "./debtRatchetCommandsWalkTestHelpers.ts";

test("test_a_lap_with_only_a_file_pick_counts_as_progress_and_the_walk_ends_complete", { timeout: 600000 }, () => {
    // Scenario: the only fix of the lap is the file pick. The debt list after the pick block is empty, so the walk ends complete.
    const repo = createRepoWithFiles(getSingleBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsOnlyPickWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    const lastStop = executeFixDebtNext("commandsOnlyPickWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" });
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_refused_pick_with_no_other_progress_ends_the_debt_loop_as_stuck", { timeout: 600000 }, () => {
    // Scenario: the stem breaks the naming rule, so the lap fixes nothing. The retry fixes nothing too, and the run ends stuck.
    const repo = createRepoWithFiles(getSingleBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsStuckWalk", repo);
    const picks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "bad_name2"), functionNamePicks: "[]" };
    const retryStop = executeFixDebtNext("commandsStuckWalk", firstStop.walkFolder, picks);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    const lastStop = executeFixDebtNext("commandsStuckWalk", firstStop.walkFolder, picks);
    assert.match(lastStop.stdout, /end: stopped/);
    assert.match(lastStop.stdout, /block: B_EXIT_DEBT_IS_STUCK/);
});

test("test_the_walk_ends_complete_with_no_debt_on_a_repo_with_one_item_of_each_kind", { timeout: 900000 }, () => {
    // Scenario: lap 1 has the file name item. The agent picks a name. Lap 2 has the split, the missing tests and the function name item.
    const repo = createRepoWithFiles(getOneItemOfEachKindFiles());
    const firstStop = executeCommandsWalkStart("commandsCompleteWalk", repo);
    assert.match(firstStop.stdout, /The filename "bad_name\.ts"/);
    const secondStop = executeFixDebtNext("commandsCompleteWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" });
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    // The agent writes the test files that the split needs, and picks the function name.
    writeRepoTestFile(repo, "longFilePart2.test.ts", "test_part_two", "getValue3", "./longFilePart2.ts");
    writeRepoTestFile(repo, "longFilePart3.test.ts", "test_part_three", "getValue4", "./longFilePart3.ts");
    const lastStop = executeFixDebtNext("commandsCompleteWalk", firstStop.walkFolder, { fileNamePicks: "[]", functionNamePicks: formatFunctionNamePicks("functions.ts", "get_user_name", "getUserName", 1) });
    assert.equal(lastStop.status, 0, lastStop.stderr);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});
