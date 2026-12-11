// The lap start picks one action and keeps the lap state.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { LapPhase } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";
import { buildLapState } from "./lapTestHelper.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { launchLap } from "./startLapLaunch.ts";
import type { LapSettings } from "./startFixLap.ts";

function createSettings(repoRoot: string): LapSettings {
    return { maxHelpers: 2, filesPerAgent: 1, repoRoot, logPath: `${repoRoot}/log.json`, maxFileLines: 100 };
}

// A repo with one file that has a long comment line, so the lap needs only a fix.
function createDebtRepo(): { repo: string; log: DebtLog } {
    const repo = createFolder();
    writeFileSync(`${repo}/a.ts`, "export {};\n");
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [1], lineCount: 1, missingTest: false };
    const log: DebtLog = { files: { "a.ts": 1 }, total: 1, details: { "a.ts": detail } };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    return { repo, log };
}

function assertDoneActionGoesBackToTheRenamePhase(): void {
    // the debt is gone in the middle of lap 2
    const repo = createFolder();
    writeLapState(repo, buildLapState({ lapCount: 2, nextPhase: LapPhase.Fix }));
    const report = launchLap(createSettings(repo), { files: {}, total: 0, details: {} }, [], []);
    assert.deepEqual([report.action, report.lapCount], ["done", 2]);
    assert.deepEqual([readLapState(repo).nextPhase, readLapState(repo).lapCount], [LapPhase.Rename, 2]);
}

function assertSplitActionStoresTheSplitFiles(): void {
    // a log with one file to split
    const { repo, log } = createDebtRepo();
    const report = launchLap(createSettings(repo), log, ["a.ts"], []);
    // the report and the state hold the absolute path, and no lap started
    assert.deepEqual(report.splitFiles, [`${repo}/a.ts`]);
    assert.deepEqual([readLapState(repo).triedSplitFiles, readLapState(repo).lapCount], [[`${repo}/a.ts`], 0]);
}

function assertNewLongPieceFromASplitGetsItsOwnSplitLap(): void {
    // a.ts had its split lap, and b.ts is a new long piece of it
    const { repo, log } = createDebtRepo();
    writeFileSync(`${repo}/b.ts`, "export {};\n");
    writeLapState(repo, buildLapState({ triedSplitFiles: [`${repo}/a.ts`] }));
    const report = launchLap(createSettings(repo), log, ["a.ts", "b.ts"], []);
    // only the new piece is split, and both are tried now
    assert.deepEqual([report.action, report.splitFiles], ["split", [`${repo}/b.ts`]]);
    assert.deepEqual(readLapState(repo).triedSplitFiles, [`${repo}/a.ts`, `${repo}/b.ts`]);
}

function assertLongHtmlFileGivesOneLeftForYouLine(): void {
    // a long .html file that no helper can split, and two lap calls
    const { repo, log } = createDebtRepo();
    const first = launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    const second = launchLap(createSettings(repo), log, ["page.html"], ["a.ts"]);
    // the first call names the file in one line
    const lines = first.leftForYou as string[];
    assert.equal(lines.length, 1);
    assert.ok(lines[0].includes(`${repo}/page.html`), lines[0]);
    // the second call gives no new line
    assert.equal(second.leftForYou, undefined);
}

function assertFirstCallStartsLapOneAndStoresTheLoadableFiles(): void {
    const { repo, log } = createDebtRepo();
    const report = launchLap(createSettings(repo), log, [], ["a.ts"]);
    // no state file before: lap 1 starts with the fix action
    assert.equal(report.action, "fix");
    assert.equal(readLapState(repo).lapCount, 1);
    assert.deepEqual(readLapState(repo).loadableFiles, [`${repo}/a.ts`]);
}

function assertRenameActionGivesTheRenames(): void {
    const { repo, log } = createDebtRepo();
    const renames = [{ path: `${repo}/a.ts`, functionName: "value" }];
    const report = launchLap(createSettings(repo), { ...log, exportedFunctionsToRename: renames }, [], ["a.ts"]);
    // the report holds the renames only, and the next call picks the first phase with debt again
    assert.deepEqual(report, { action: "rename", total: 1, renames });
    assert.deepEqual([readLapState(repo).nextPhase, readLapState(repo).loadableFiles], [LapPhase.Rename, [`${repo}/a.ts`]]);
}

function assertValuesActionStoresTheLoadableFiles(): void {
    // the one debt message is on an exported value
    const { repo, log } = createDebtRepo();
    writeFileSync(`${repo}/a.ts`, "export const VALUES: string[] = [];\n");
    log.details["a.ts"] = { ...log.details["a.ts"], longCommentLines: [], eslintMessages: [{ line: 1, column: 1, message: "x" }] };
    writeFileSync(`${repo}/log.json`, JSON.stringify(log));
    assert.equal(launchLap(createSettings(repo), log, [], ["a.ts"]).action, "values");
    // the fix phase is next, and the file that loads is stored
    assert.deepEqual([readLapState(repo).nextPhase, readLapState(repo).loadableFiles], [LapPhase.Fix, [`${repo}/a.ts`]]);
}

function assertStopForTheSameDebtStaysStop(): void {
    // lap 1 ran, and the debt is still the same on the next two calls
    const { repo, log } = createDebtRepo();
    launchLap(createSettings(repo), log, [], ["a.ts"]);
    assert.equal(launchLap(createSettings(repo), log, [], ["a.ts"]).action, "stop");
    assert.equal(launchLap(createSettings(repo), log, [], ["a.ts"]).action, "stop");
    // no more lap is counted
    assert.equal(readLapState(repo).lapCount, 1);
}

function main(): void {
    test("test_done_action_goes_back_to_the_rename_phase", assertDoneActionGoesBackToTheRenamePhase);
    test("test_split_action_stores_the_split_files", assertSplitActionStoresTheSplitFiles);
    test("test_new_long_piece_from_a_split_gets_its_own_split_lap", assertNewLongPieceFromASplitGetsItsOwnSplitLap);
    test("test_long_html_file_gives_one_left_for_you_line", assertLongHtmlFileGivesOneLeftForYouLine);
    test("test_first_call_starts_lap_one_and_stores_the_loadable_files",assertFirstCallStartsLapOneAndStoresTheLoadableFiles);
    test("test_rename_action_gives_the_renames", assertRenameActionGivesTheRenames);
    test("test_values_action_stores_the_loadable_files", assertValuesActionStoresTheLoadableFiles);
    test("test_stop_for_the_same_debt_stays_stop", assertStopForTheSameDebtStaysStop);
}

if (import.meta.main) {
    main();
}
