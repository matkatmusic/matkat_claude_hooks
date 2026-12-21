import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { executeCommandsWalkStart, executeFixDebtNext, formatFileNamePicks, getSingleBadFileNameFiles, getTwoBadFileNameFiles } from "./debtRatchetCommandsWalkTestHelpers.ts";

test("test_the_retry_stop_shows_the_refusal_line_of_the_lap_before_and_a_good_pick_ends_complete", { timeout: 600000 }, () => {
    // Scenario: the only pick is refused, so the lap fixes nothing and the retry stop comes.
    const repo = createRepoWithFiles(getSingleBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsRetryRefusalWalk", repo);
    const refusedPicks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "bad_name2"), functionNamePicks: "[]" };
    const retryStop = executeFixDebtNext("commandsRetryRefusalWalk", firstStop.walkFolder, refusedPicks);
    // The retry stop is B_FIX_DEBT, and its instruction holds the refusal line of the lap before.
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    assert.match(retryStop.stdout, /"refusedFileNamePicks":\[\{[^\]]*naming rule/);
    // The agent hands back a good pick, and the walk ends complete with no debt.
    const goodPicks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" };
    const lastStop = executeFixDebtNext("commandsRetryRefusalWalk", firstStop.walkFolder, goodPicks);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_second_refused_pick_with_no_progress_still_ends_stuck_after_the_retry", { timeout: 600000 }, () => {
    // Scenario: the refused pick is handed back in the retry lap too, so the retry lap fixes nothing.
    const repo = createRepoWithFiles(getSingleBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsRetryStuckWalk", repo);
    const refusedPicks = { fileNamePicks: formatFileNamePicks("bad_name.ts", "bad_name2"), functionNamePicks: "[]" };
    const retryStop = executeFixDebtNext("commandsRetryStuckWalk", firstStop.walkFolder, refusedPicks);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    const lastStop = executeFixDebtNext("commandsRetryStuckWalk", firstStop.walkFolder, refusedPicks);
    assert.match(lastStop.stdout, /end: stopped/);
    assert.match(lastStop.stdout, /block: B_EXIT_DEBT_IS_STUCK/);
});

test("test_the_result_of_a_lap_with_no_refusal_replaces_the_refusal_of_the_lap_before", { timeout: 600000 }, () => {
    // Scenario: lap 1 has a refused pick and a good pick, so the next stop shows the refusal.
    const repo = createRepoWithFiles(getTwoBadFileNameFiles());
    const firstStop = executeCommandsWalkStart("commandsReplaceRefusalWalk", repo);
    const pickTexts = [JSON.stringify({ path: "bad_name.ts", newStem: "bad_name2" }), JSON.stringify({ path: "other_name.ts", newStem: "otherName" })];
    const secondStop = executeFixDebtNext("commandsReplaceRefusalWalk", firstStop.walkFolder, { fileNamePicks: pickTexts, functionNamePicks: "[]" });
    assert.match(secondStop.stdout, /naming rule/);
    // Lap 2 has a good pick only, so the third stop shows the new result and not the old refusal.
    const thirdStop = executeFixDebtNext("commandsReplaceRefusalWalk", firstStop.walkFolder, { fileNamePicks: formatFileNamePicks("bad_name.ts", "badName"), functionNamePicks: "[]" });
    assert.match(thirdStop.stdout, /block: B_FIX_DEBT/);
    assert.match(thirdStop.stdout, /"refusedFileNamePicks":\[\]/);
    assert.doesNotMatch(thirdStop.stdout, /naming rule/);
});
