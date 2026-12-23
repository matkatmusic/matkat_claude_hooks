import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { countLongCommentItems } from "./debtRatchetRunFreshStuckTestHelpers.ts";
import { createRepoWithTwoSources, executeProgressWalkStart, writeTwoSources } from "./debtRatchetRunProgressTestHelpers.ts";
import { executeDebtWalkNext } from "./debtWalkTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

test("test_the_progress_run_diagram_has_no_problem_and_no_warning", () => {
    // const result = validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunProgress.mmd"));
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunProgress.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_progress_fix_debt_diagram_has_no_problem_and_no_warning", () => {
    // const result = validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunFixDebtProgress.mmd"));
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtProgress.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_no_rules_run_diagram_has_no_problem_and_no_warning", () => {
    // const result = validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunNoRules.mmd"));
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunNoRules.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_the_no_rules_fix_debt_diagram_has_no_problem_and_no_warning", () => {
    // const result = validateDiagramGrammar(join(import.meta.dirname, "debtRatchetRunFixDebtNoRules.mmd"));
    const result = validateDiagramGrammar(join(import.meta.dirname, "diagrams", "debtRatchetRunFixDebtNoRules.mmd"));
    // assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] });
    assert.deepEqual(result, { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: [] });
});

test("test_a_repo_with_no_debt_ends_complete_at_once_in_the_progress_run", { timeout: 300000 }, () => {
    const repo = createRepoWithTwoSources(0, 0);
    const run = executeProgressWalkStart("progressCleanWalk", repo);
    assert.match(run.stdout, /end: complete/);
    assert.match(run.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_lap_that_fixes_some_items_lists_all_items_that_are_left_in_the_next_lap", { timeout: 600000 }, () => {
    // three equal items: the first stop lists three
    const repo = createRepoWithTwoSources(3, 0);
    const firstStop = executeProgressWalkStart("progressKeepWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(firstStop.stdout), 3);
    // the agent fixes one item: the two items that are left are not stuck, the next lap lists them
    writeTwoSources(repo, 2, 0);
    const secondStop = executeDebtWalkNext("progressKeepWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(secondStop.stdout), 2);
    // the agent runs Next with no work: that lap fixed nothing, so the debt loop ends and the run retries one time
    const retryStop = executeDebtWalkNext("progressKeepWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    assert.doesNotMatch(retryStop.stdout, /end: stopped/);
});

test("test_a_lap_that_fixes_one_item_and_makes_more_new_items_lists_the_new_items", { timeout: 600000 }, () => {
    const repo = createRepoWithTwoSources(1, 0);
    const firstStop = executeProgressWalkStart("progressNewItemsWalk", repo);
    assert.equal(countLongCommentItems(firstStop.stdout), 1);
    // the item is fixed and two new items are in another file: the lap made progress
    writeTwoSources(repo, 0, 2);
    const secondStop = executeDebtWalkNext("progressNewItemsWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(secondStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(secondStop.stdout), 2);
    assert.match(secondStop.stdout, /getOther\.py: long comment/);
});

test("test_a_lap_that_fixes_every_item_ends_complete", { timeout: 600000 }, () => {
    const repo = createRepoWithTwoSources(2, 0);
    const firstStop = executeProgressWalkStart("progressAllFixedWalk", repo);
    writeTwoSources(repo, 0, 0);
    const lastStop = executeDebtWalkNext("progressAllFixedWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(lastStop.stdout, /end: complete/);
    assert.match(lastStop.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_lap_that_fixes_nothing_makes_all_the_debt_stuck_and_the_run_retries_one_time", { timeout: 600000 }, () => {
    const repo = createRepoWithTwoSources(3, 0);
    const firstStop = executeProgressWalkStart("progressNothingWalk", repo);
    assert.equal(countLongCommentItems(firstStop.stdout), 3);
    // Next at once with no work: the lap fixed nothing, the debt loop ends, the run retries and lists the debt again
    const retryStop = executeDebtWalkNext("progressNothingWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    assert.equal(countLongCommentItems(retryStop.stdout), 3);
    // a second lap that fixes nothing after the retry: the run stops, and the stop names the debt of the last scan one time
    const lastStop = executeDebtWalkNext("progressNothingWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(lastStop.stdout, /end: stopped/);
    assert.match(lastStop.stdout, /block: B_EXIT_DEBT_IS_STUCK/);
    assert.equal(countLongCommentItems(lastStop.stdout), 3);
});

test("test_a_lap_that_makes_the_list_of_an_earlier_lap_makes_all_the_debt_stuck", { timeout: 900000 }, () => {
    // the list of the first stop is one item in getValue.py
    const repo = createRepoWithTwoSources(1, 0);
    const firstStop = executeProgressWalkStart("progressRepeatWalk", repo);
    assert.match(firstStop.stdout, /getValue\.py: long comment/);
    // the agent moves the comment to getOther.py: the lap made progress and the next lap lists the other item
    writeTwoSources(repo, 0, 1);
    const secondStop = executeDebtWalkNext("progressRepeatWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(secondStop.stdout, /getOther\.py: long comment/);
    // the agent moves it back: the list is the list of the first stop, so it is stuck and the run retries with a fresh loop
    writeTwoSources(repo, 1, 0);
    const retryStop = executeDebtWalkNext("progressRepeatWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retryStop.stdout, /getValue\.py: long comment/);
    // the same two moves in the retry: the run stops, and no fixed count of laps is needed
    writeTwoSources(repo, 0, 1);
    const retrySecondStop = executeDebtWalkNext("progressRepeatWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retrySecondStop.stdout, /getOther\.py: long comment/);
    writeTwoSources(repo, 1, 0);
    const lastStop = executeDebtWalkNext("progressRepeatWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(lastStop.stdout, /end: stopped/);
    assert.match(lastStop.stdout, /block: B_EXIT_DEBT_IS_STUCK/);
});
