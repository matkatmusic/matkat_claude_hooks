/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// launchLap picks the action of one lap, stores the lap state, and returns the report.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readLapState } from "./lapState.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { launchLap } from "./startLapLaunch.ts";
import { createDebtRepo, createSettings } from "./startLapLaunchTestHelper.ts";

test("test_no_debt_gives_the_done_action", () => {
    // a repo with no debt
    const repo = createFolder();
    // the lap picks the done action
    const report = launchLap(createSettings(repo), { files: {}, total: 0, details: {} }, [], []);
    assert.equal(report.action, "done");
});

test("test_no_debt_gives_no_left_for_you_lines", () => {
    // a repo with no debt
    const repo = createFolder();
    // the report holds no left for you key
    const report = launchLap(createSettings(repo), { files: {}, total: 0, details: {} }, [], []);
    assert.equal("leftForYou" in report, false);
});

test("test_one_file_with_debt_gives_the_fix_action", () => {
    // a repo with one file that has debt
    const { repo, log } = createDebtRepo();
    // the lap picks the fix action
    const report = launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.equal(report.action, "fix");
});

test("test_first_lap_stores_lap_count_one", () => {
    // a repo with one file that has debt and no lap state
    const { repo, log } = createDebtRepo();
    // the first lap runs
    launchLap(createSettings(repo), log, [], ["a.ts"]);
    // the stored lap count is 1
    assert.equal(readLapState(repo).lapCount, 1);
});

test("test_fix_action_stores_the_loadable_files", () => {
    // a repo with one file that has debt
    const { repo, log } = createDebtRepo();
    // the fix lap runs
    launchLap(createSettings(repo), log, [], ["a.ts"]);
    // the stored loadable files hold the absolute path of the file
    assert.deepEqual(readLapState(repo).loadableFiles, [`${repo}/a.ts`]);
});

test("test_split_action_stores_no_loadable_files", () => {
    // a repo with one file that is too long
    const { repo, log } = createDebtRepo();
    // the split lap runs
    const report = launchLap(createSettings(repo), log, ["a.ts"], []);
    assert.equal(report.action, "split");
    // the stored loadable files stay empty
    assert.deepEqual(readLapState(repo).loadableFiles, []);
});

test("test_split_action_gives_absolute_split_files", () => {
    // a repo with one file that is too long
    const { repo, log } = createDebtRepo();
    // the split lap runs
    const report = launchLap(createSettings(repo), log, ["a.ts"], []);
    // the report names the file with its absolute path
    assert.deepEqual(report.splitFiles, [`${repo}/a.ts`]);
});

test("test_split_action_gives_the_max_file_lines", () => {
    // a repo with one file that is too long
    const { repo, log } = createDebtRepo();
    // the split lap runs
    const report = launchLap(createSettings(repo), log, ["a.ts"], []);
    // the report holds the line limit of the settings
    assert.equal(report.maxFileLines, 100);
});
*/
