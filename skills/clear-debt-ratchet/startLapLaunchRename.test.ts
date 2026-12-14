/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// launchLap picks the action of one lap, stores the lap state, and returns the report.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { createPythonLog } from "./pythonLeftLinesTestHelpers.ts";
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
// test("test_rename_action_gives_the_renames", assertRenameActionGivesTheRenames);

// A rename is a phase of its own: the next call picks the first phase with debt again.
test("test_rename_action_keeps_the_rename_phase_as_the_next_phase", () => {
    // a repo with one file that has debt and one function to rename
    const { repo, log } = createDebtRepo();
    const renames = [{ path: `${repo}/a.ts`, functionName: "value" }];
    // the rename lap runs
    launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
    // the next phase is values
    // assert.equal(readLapState(repo).nextPhase, LapPhase.Values);
    assert.equal(readLapState(repo).nextPhase, LapPhase.Rename);
});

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
// test("test_long_html_file_gives_one_left_for_you_line", assertLongHtmlFileGivesOneLeftForYouLine);

test("test_long_html_file_is_reported_one_time", () => {
    // a repo with a long html file, and a first lap that reported it
    const { repo, log } = createDebtRepo();
    launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    // the second lap runs
    const second = launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    // the second report holds no left for you key
    assert.equal(second.leftForYou, undefined);
});

test("test_split_lap_reports_no_left_for_you_lines", () => {
    // a repo with a long html file and a long ts file in the same lap
    const { repo, log } = createDebtRepo();
    // the split lap runs
    const report = launchLap(createSettings(repo), log, ["page.html", "a.ts"], []);
    // the report holds no left for you key
    assert.equal(report.leftForYou, undefined);
});

test("test_same_debt_gives_the_stop_action", () => {
    // lap 1 ran, and the debt is still the same
    const { repo, log } = createDebtRepo();
    launchLap(createSettings(repo), log, [], ["a.ts"]);
    // the next lap runs
    const report = launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.equal(report.action, "stop");
});

test("test_done_action_keeps_the_lap_count", () => {
    // the debt is gone in the middle of lap 2
    const repo = createFolder();
    writeLapState(repo, buildLapState({ lapCount: 2, nextPhase: LapPhase.Fix }));
    // the lap runs
    launchLap(createSettings(repo), { files: {}, total: 0, details: {} }, [], []);
    // the lap count stays 2
    assert.equal(readLapState(repo).lapCount, 2);
});

test("test_a_python_rename_lap_has_a_left_for_you_line", () => {
    // lap with one .py rename entry
    const { repo, log } = createDebtRepo();
    const renames = [{ path: `${repo}/a.py`, functionName: "userCheck" }];
    const report = launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
    // report.leftForYou has one line that names the function
    assert.deepEqual(report.leftForYou, [`left for you: ${repo}/a.py: userCheck gets a new name. The Python rename tool does not follow getattr, strings or code outside .py files.`]);
});

test("test_a_fix_lap_with_an_untested_python_file_has_a_left_for_you_line", () => {
    // fix lap, one .py file with missingTest
    const { repo } = createDebtRepo();
    writeFileSync(`${repo}/a.py`, "VALUE = 1\n");
    writeFileSync(`${repo}/log.json`, JSON.stringify(createPythonLog(true)));
    const report = launchLap(createSettings(repo), createPythonLog(true), [], ["a.py"]);
    // report.leftForYou holds the tracer line
    assert.equal(report.action, "fix");
    assert.deepEqual(report.leftForYou, ["left for you: no script traces Python calls. Check that no new Python test starts tmux, claude, a network call or a live model."]);
});

test("test_a_typescript_rename_lap_has_no_left_for_you_line", () => {
    const { repo, log } = createDebtRepo();
    const renames = [{ path: `${repo}/a.ts`, functionName: "value" }];
    const report = launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
    assert.equal(report.leftForYou, undefined);
});
*/
