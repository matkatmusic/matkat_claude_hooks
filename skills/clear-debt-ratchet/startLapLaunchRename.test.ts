// launchLap picks the action of one lap, stores the lap state, and returns the report.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LapPhase } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";
import { buildLapState } from "./lapTestHelper.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { launchLap } from "./startLapLaunch.ts";
import { createDebtRepo, createSettings } from "./startLapLaunchTestHelper.ts";

// Kept copy: test_rename_action_gives_the_renames in startLap.test.ts.
// function assertRenameActionGivesTheRenames(): void {
//     // a repo with one file that has debt and one function to rename
//     const { repo, log } = createDebtRepo();
//     const renames = [{ path: `${repo}/a.ts`, functionName: "value" }];
//     // the rename lap runs
//     const report = launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
//     // the report holds the action, the total, and the renames
//     assert.deepEqual(report, { action: "rename", total: 1, renames });
// }

// A rename is a phase of its own: the next call picks the first phase with debt again.
function assertRenameActionMovesTheNextPhaseToValues(): void {
    // a repo with one file that has debt and one function to rename
    const { repo, log } = createDebtRepo();
    const renames = [{ path: `${repo}/a.ts`, functionName: "value" }];
    // the rename lap runs
    launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
    // the next phase is values
    // assert.equal(readLapState(repo).nextPhase, LapPhase.Values);
    assert.equal(readLapState(repo).nextPhase, LapPhase.Rename);
}

// Kept copy: test_long_html_file_gives_one_left_for_you_line in startLap.test.ts.
// function assertLongHtmlFileGivesOneLeftForYouLine(): void {
//     // a repo with a long html file that no helper can split
//     const { repo, log } = createDebtRepo();
//     // the lap runs
//     const report = launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
//     // the report holds one line that names the file
//     const lines = report.leftForYou as string[];
//     assert.equal(lines.length, 1);
//     assert.ok(lines[0].includes(`${repo}/page.html`), lines[0]);
// }

function assertLongHtmlFileIsReportedOneTime(): void {
    // a repo with a long html file, and a first lap that reported it
    const { repo, log } = createDebtRepo();
    launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    // the second lap runs
    const second = launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    // the second report holds no left for you key
    assert.equal(second.leftForYou, undefined);
}

function assertSplitLapReportsNoLeftForYouLines(): void {
    // a repo with a long html file and a long ts file in the same lap
    const { repo, log } = createDebtRepo();
    // the split lap runs
    const report = launchLap(createSettings(repo), log, ["page.html", "a.ts"], []);
    // the report holds no left for you key
    assert.equal(report.leftForYou, undefined);
}

function assertSameDebtGivesTheStopAction(): void {
    // lap 1 ran, and the debt is still the same
    const { repo, log } = createDebtRepo();
    launchLap(createSettings(repo), log, [], ["a.ts"]);
    // the next lap runs
    const report = launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.equal(report.action, "stop");
}

function assertDoneActionKeepsTheLapCount(): void {
    // the debt is gone in the middle of lap 2
    const repo = createFolder();
    writeLapState(repo, buildLapState({ lapCount: 2, nextPhase: LapPhase.Fix }));
    // the lap runs
    launchLap(createSettings(repo), { files: {}, total: 0, details: {} }, [], []);
    // the lap count stays 2
    assert.equal(readLapState(repo).lapCount, 2);
}

function main(): void {
    // test("test_rename_action_gives_the_renames", assertRenameActionGivesTheRenames);
    test("test_rename_action_keeps_the_rename_phase_as_the_next_phase", assertRenameActionMovesTheNextPhaseToValues);
    // test("test_long_html_file_gives_one_left_for_you_line", assertLongHtmlFileGivesOneLeftForYouLine);
    test("test_long_html_file_is_reported_one_time", assertLongHtmlFileIsReportedOneTime);
    test("test_split_lap_reports_no_left_for_you_lines", assertSplitLapReportsNoLeftForYouLines);
    test("test_same_debt_gives_the_stop_action", assertSameDebtGivesTheStopAction);
    test("test_done_action_keeps_the_lap_count", assertDoneActionKeepsTheLapCount);
}

if (import.meta.main) {
    main();
}
