/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// A function that cannot be renamed leaves its file to the user, and the loop goes on.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { DebtPhase } from "./debtPhases.ts";
import { addFailedRenames } from "./failedRenames.ts";
import { LapActionName } from "./lapAction.ts";
import { createEmptyLapState, readLapState, removeGivenUpFiles, removeLapState, writeLapState } from "./lapState.ts";
import { launchLap } from "./startLapLaunch.ts";
import { createDebtRepo, createSettings } from "./startLapLaunchTestHelper.ts";

test("test_a_failed_rename_stays_in_the_given_up_list_after_the_run", () => {
    const { repo } = createDebtRepo();
    addFailedRenames(repo, [`${repo}/a.ts`, "a.ts"]);
    removeLapState(repo);
    assert.deepEqual(readLapState(repo).failedRenameFiles, [`${repo}/a.ts`]);
});

test("test_the_rest_phase_runs_when_one_file_cannot_be_renamed", () => {
    const { repo, log } = createDebtRepo();
    writeFileSync(`${repo}/b.ts`, "export {};\n");
    log.files["b.ts"] = 1;
    log.details["b.ts"] = log.details["a.ts"];
    log.exportedFunctionsToRename = [{ path: `${repo}/a.ts`, functionName: "alpha" }];
    // The fix phase reads the log from its file.
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    // The names lap ran, and its one rename failed.
    writeLapState(repo, { ...createEmptyLapState(), lastLapDebtLines: [`${repo}/a.ts: alpha`] });
    addFailedRenames(repo, [`${repo}/a.ts`]);
    const report =launchLap(createSettings(repo), log, [], ["a.ts", "b.ts"]);
    // The loop does not stop: the rest phase runs, and the report names the file.
    assert.equal(report.action, LapActionName.Fix);
    assert.equal((report.leftForYou as string[]).length, 1);
    assert.ok(String(report.leftForYou).includes(`${repo}/a.ts`));
    assert.deepEqual(readLapState(repo).loadableFiles, [`${repo}/b.ts`]);
});

test("test_only_a_file_that_cannot_be_renamed_ends_the_loop_with_one_line", () => {
    const { repo, log } = createDebtRepo();
    log.exportedFunctionsToRename = [{ path: `${repo}/a.ts`, functionName: "alpha" }];
    addFailedRenames(repo, [`${repo}/a.ts`]);
    const first = launchLap(createSettings(repo), log, [], ["a.ts"]);
    const second = launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.equal(first.action, LapActionName.Done);
    assert.equal((first.leftForYou as string[]).length, 1);
    assert.equal(second.leftForYou, undefined);
});

test("test_each_command_clears_only_its_own_given_up_list", () => {
    const { repo } = createDebtRepo();
    const state = { ...createEmptyLapState(), triedSplitFiles: ["/long.ts"], failedRenameFiles: ["/named.ts"] };
    const listsAfter: string[][][] = [];
    for (const onlyPhase of [DebtPhase.Rest, DebtPhase.Names, DebtPhase.Split, undefined]) {
        writeLapState(repo, state);
        removeLapState(repo);
        removeGivenUpFiles(repo, onlyPhase);
        listsAfter.push([readLapState(repo).triedSplitFiles, readLapState(repo).failedRenameFiles]);
    }
    assert.deepEqual(listsAfter, [[["/long.ts"], ["/named.ts"]], [["/long.ts"], []], [[], ["/named.ts"]], [[], []]]);
});
*/
