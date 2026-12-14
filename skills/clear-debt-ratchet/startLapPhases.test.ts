/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// launchLap works on the first debt phase, and a phase command works on its phase only.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtPhase } from "./debtPhases.ts";
import { readLapState, removeLapState } from "./lapState.ts";
import { launchLap } from "./startLapLaunch.ts";
import { createSettings } from "./startLapLaunchTestHelper.ts";
import { createFormRepo, createPutBackRepo, createPutBackSourceRepo } from "./startLapPhasesTestHelpers.ts";

test("test_the_tests_phase_gives_only_the_test_form_files_to_the_fix_lap", () => {
    const { repo, log } = createFormRepo();
    const report = launchLap(createSettings(repo), log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual([report.action, report.fixFileCount], ["fix", 1]);
    assert.ok(readLapState(repo).lastLapDebtLines![0].startsWith("b.test.ts:1: "));
});

test("test_a_file_put_back_in_the_tests_phase_gets_no_work_in_later_phases", () => {
    // b.test.ts keeps its form debt, and the run goes on to the rest phase
    const { repo, log } = createPutBackRepo("b.test.ts");
    const report = launchLap(createSettings(repo), log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual([report.action, report.fixFileCount], ["fix", 1]);
    assert.ok(readLapState(repo).lastLapDebtLines![0].startsWith("a.ts:"));
});

test("test_a_put_back_file_is_not_split", () => {
    // a.ts is too long, but the guard put it back
    const { repo, log } = createPutBackSourceRepo();
    const report = launchLap(createSettings(repo), log, ["a.ts"], []);
    assert.equal(report.action, "done");
});

test("test_the_debt_of_a_put_back_file_stays_in_the_end_count", () => {
    // no helper gets the file, but the debt is still there
    const { repo, log } = createPutBackSourceRepo();
    const report = launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.deepEqual([report.total, report.filesWithDebt], [1, [{ filePath: "a.ts", count: 1 }]]);
    assert.equal(report.reason, "only the files that are left for you have debt");
});

test("test_a_put_back_file_gets_no_rename", () => {
    // a.ts has a bad name, but the guard put it back
    const { repo, log } = createPutBackSourceRepo();
    const renameLog = { ...log, exportedFunctionsToRename: [{ path: "a.ts", functionName: "thing" }] };
    const report = launchLap(createSettings(repo), renameLog, [], []);
    assert.equal(report.action, "done");
});

test("test_the_next_lap_state_keeps_the_put_back_files", () => {
    // a later lap of the same run skips the file too
    const { repo, log } = createPutBackRepo("b.test.ts");
    launchLap(createSettings(repo), log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual(readLapState(repo).putBackFiles, [`${repo}/b.test.ts`]);
});

test("test_a_new_run_starts_with_no_put_back_file", () => {
    // the run start removes the lap state
    const { repo } = createPutBackRepo("b.test.ts");
    removeLapState(repo);
    assert.deepEqual(readLapState(repo).putBackFiles, []);
});

test("test_a_phase_command_stops_when_an_earlier_phase_has_debt", () => {
    const { repo, log } = createFormRepo();
    const report = launchLap({ ...createSettings(repo), onlyPhase: DebtPhase.Rest }, log, [], ["a.ts", "b.test.ts"]);
    assert.deepEqual([report.action, report.reason], ["stop", "run /clear-debt-ratchet tests first to clear 1 lines of test file form debt"]);
});
*/
