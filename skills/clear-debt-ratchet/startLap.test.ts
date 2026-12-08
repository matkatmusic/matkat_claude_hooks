// The lap start picks the next action and keeps the lap state.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { LapKind } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";
import { createFolder } from "./skillBodyTestHelper.ts";
import { launchLap } from "./startLap.ts";
import type { LapSettings } from "./startFixLap.ts";

function createSettings(repoRoot: string): LapSettings {
    return { maxHelpers: 2, filesPerAgent: 1, repoRoot, logPath: `${repoRoot}/log.json`, maxFileLines: 100 };
}

function assertDoneActionKeepsTheStateFile(): void {
    // a repo with one old fix lap in the state file
    const repo = createFolder();
    const oldState = { laps: [{ kind: LapKind.Fix, total: 3, splitFiles: [] }], loadableFiles: ["/a.ts"] };
    writeLapState(repo, oldState);
    // a log with no debt ends the loop
    const emptyLog: DebtLog = { files: {}, total: 0, details: {} };
    const report = launchLap(createSettings(repo), emptyLog, [], []);
    assert.equal(report.action, "done");
    // the state file stays as it was
    assert.deepEqual(readLapState(repo), oldState);
}
test("test_done_action_keeps_the_state_file", assertDoneActionKeepsTheStateFile);

function assertSplitActionAddsOneSplitRecord(): void {
    // a log with one file to split
    const repo = createFolder();
    const log: DebtLog = { files: { "long.ts": 1 }, total: 1, details: {} };
    const report = launchLap(createSettings(repo), log, ["long.ts"], []);
    // the report and the one new record hold the absolute path
    assert.deepEqual(report.splitFiles, [`${repo}/long.ts`]);
    assert.deepEqual(readLapState(repo).laps, [{ kind: LapKind.Split, total: 1, splitFiles: [`${repo}/long.ts`] }]);
}
test("test_split_action_adds_one_split_record", assertSplitActionAddsOneSplitRecord);

function assertFileNameLayerIsRenamedAndScannedAgain(): void {
    // a repo with one bad file name, and a text file that names it, which the rename cannot change
    const repo = createRepo({ "a-b.ts": getSourceText(), "run.txt": "bun a-b.ts\n" });
    const run = spawnSync("bun", [`${import.meta.dirname}/startLap.ts`, "2"], { cwd: repo, encoding: "utf8" });
    rmSync(readDebtPaths(repo).logPath, { force: true });
    assert.equal(run.status, 0, run.stderr);
    // stdout is one JSON object and nothing else
    const report = JSON.parse(run.stdout);
    // the file has the new name, and the second scan led to a fix lap
    assert.ok(existsSync(`${repo}/aB.ts`));
    assert.equal(report.action, "fix");
    assert.ok(report.leftForYou.length > 0, run.stdout);
}
test("test_file_name_layer_is_renamed_and_scanned_again", { timeout: 60000 }, assertFileNameLayerIsRenamedAndScannedAgain);
