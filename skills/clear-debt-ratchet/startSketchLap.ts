#!/usr/bin/env bun
// Scans the whole repo for one lap and prints the next box of the sketch as one JSON object.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { DebtKind } from "./debtKinds.ts";
import { listBoxLaunchers, listBoxLoadableFiles, type BoxFields, type SketchLap } from "./launchSketchBox.ts";
import { readDebtOrder, readDebtPaths } from "./orderDebtFixes.ts";
import { listPythonPaths } from "./pythonChecks.ts";
import { listProjectRunnerLines } from "./pythonRunners.ts";
import { formatDebtKey, type RunDebt } from "./runDebt.ts";
import { readRunState, writeRunState, type RunState } from "./runState.ts";
// import { buildRunDebt, type RunDebt } from "./runDebt.ts";
import { scanRunDebt } from "./scanRunDebt.ts";
import { selectLoopBlock } from "./selectDebtBlock.ts";
import type { SketchBlock } from "./sketchBlock.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";
import { removeEarlierTmuxFolders } from "./tmuxFolders.ts";
import { getRemainingDebtPath } from "./writeRunReport.ts";

export interface LapAnswer extends BoxFields {
    block: SketchBlock;
    debtCounts: Record<string, number>;
}

// The output is captured, so only the JSON object reaches stdout.
function scanRepo(): void {
    const programPath = `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
    const run = spawnSync("bun", [programPath], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const hasFailed = run.status !== 0;
    if (hasFailed)
        throw new Error(`${programPath} failed: ${run.error?.message ?? run.stderr}`);
}

function countDebt(debt: RunDebt): Record<string, number> {
    const debtCounts: Record<string, number> = {};
    for (const kind of Object.values(DebtKind))
        debtCounts[kind] = debt[kind].length;
    return debtCounts;
}

// The lines are in the order of the sketch questions, so the stuck kind comes first.
function writeRemainingDebt(repoRoot: string, debt: RunDebt): void {
    const debtPath = getRemainingDebtPath(repoRoot);
    mkdirSync(dirname(debtPath), { recursive: true });
    writeFileSync(debtPath, [...Object.values(debt).flat(), ""].join("\n"));
}

// A lost test stays debt only while the old copy of the tests stays.
function updateTestSnapshot(repoRoot: string, lossCount: number): void {
    const hasLosses = lossCount > 0;
    if (!hasLosses)
        writeTestSnapshot(repoRoot);
}

// The helpers that edit a .py file get these lines.
function listRunnerFields(repoRoot: string): BoxFields {
    const pythonPaths = listPythonPaths(repoRoot);
    const hasPythonFiles = pythonPaths.length > 0;
    if (!hasPythonFiles)
        return {};
    return { pythonRunnerLines: listProjectRunnerLines(repoRoot, pythonPaths) };
}

function addFixLap(state: RunState, lap: SketchLap): void {
    state.debtKeys.push(formatDebtKey(lap.scan.debt));
    state.hasFoundDebt = true;
    state.lapCount += 1;
    state.loadableFiles = [...new Set([...state.loadableFiles, ...listBoxLoadableFiles(lap)])];
}

// The state changes after the launch: a launch that fails must not count as a lap.
// function buildLapAnswer(lap: SketchLap, state: RunState): LapAnswer {
function buildLapAnswer(lap: SketchLap, state: RunState, callNumber: number): LapAnswer {
    const { repoRoot } = lap.settings;
    const block = selectLoopBlock(lap.scan.debt, state.debtKeys);
    const answer = { block, debtCounts: countDebt(lap.scan.debt) };
    const launchBox = listBoxLaunchers()[block];
    if (launchBox === undefined)
        return answer;
    const fields = launchBox(lap);
    addFixLap(state, lap);
    // writeRunState(repoRoot, state);
    // return { ...answer, ...fields, ...listRunnerFields(repoRoot) };
    const lapAnswer = { ...answer, ...fields, ...listRunnerFields(repoRoot) };
    // One write holds the debt key and the answer, so they cannot differ.
    state.lastLap = { callNumber, answer: lapAnswer };
    writeRunState(repoRoot, state);
    return lapAnswer;
}

function printStoredLap(repoRoot: string, callNumber: number): boolean {
    const { lastLap } = readRunState(repoRoot);
    const isSecondScan = lastLap?.callNumber === callNumber;
    if (!isSecondScan)
        return false;
    console.log(JSON.stringify(lastLap.answer));
    return true;
}

// The same check as in startLap.ts, which S_TURN_OFF_OLD turns off.
function parsePositiveNumber(text: string, meaning: string): number {
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(text);
    if (!isPositiveWholeNumber)
        throw new Error(`startSketchLap.ts needs ${meaning}, 1 or more, got: ${text}`);
    return Number(text);
}

// A place that a rename could not repair is debt: two laps with the same places stop the run.
function addOpenPlaces(debt: RunDebt): string[] {
    const openPlaces: string[] = JSON.parse(process.argv[4]);
    debt.other.push(...openPlaces);
    return openPlaces;
}

async function printNewLap(paths: ReturnType<typeof readDebtPaths>, maxHelpers: number, filesPerAgent: number, callNumber: number): Promise<void> {
    const { repoRoot, logPath, maxFileLines } = paths;
    removeEarlierTmuxFolders(repoRoot);
    scanRepo();
    const { log, splitFiles } = readDebtOrder();
    const state = readRunState(repoRoot);
    const scan = await scanRunDebt(repoRoot, { log, splitFiles }, state);
    const openPlaces = addOpenPlaces(scan.debt);
    writeRemainingDebt(repoRoot, scan.debt);
    updateTestSnapshot(repoRoot, scan.lossLines.length);
    // // A file name layer log holds only file names: its line counts make no debt.
    // const longFiles = log.isFileNameLayer ? [] : splitFiles;
    // const debt = buildRunDebt(log, longFiles, [], [], []);
    // console.log(JSON.stringify({ block: selectLoopBlock(debt, []), debtCounts: countDebt(debt) }));
    const settings = { maxHelpers, filesPerAgent, repoRoot, logPath, maxFileLines };
    // console.log(JSON.stringify(buildLapAnswer({ settings, log, splitFiles, scan, openPlaces }, state)));
    console.log(JSON.stringify(buildLapAnswer({ settings, log, splitFiles, scan, openPlaces }, state, callNumber)));
}

// The stored answer comes before every other step: a new scan removes the folders of the box.
async function main(): Promise<void> {
    const maxHelpers = parsePositiveNumber(String(process.argv[2]), "the max number of helpers");
    const filesPerAgent = parsePositiveNumber(String(process.argv[3]), "the number of files per agent");
    const paths = readDebtPaths(process.cwd());
    const callNumber = parsePositiveNumber(String(process.argv[5]), "the call number");
    const isPrinted = printStoredLap(paths.repoRoot, callNumber);
    if (!isPrinted)
        await printNewLap(paths, maxHelpers, filesPerAgent, callNumber);
}

if (import.meta.main) {
    main();
}
