// import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { rmSync } from "node:fs";
import { dirname } from "node:path";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { getRunStatePath, getStartTestsPath } from "./runState.ts";
/* Out of use: S_TURN_OFF_OLD. runState.ts holds the memory of a run now.
import { LapPhase } from "./lapAction.ts";
import { DebtPhase } from "./debtPhases.ts";
import type { TypeCheckError } from "./typeChecks.ts";

export interface LapState {
    lapCount: number;
    // The rename phase means: the next call starts a new lap.
    nextPhase: LapPhase;
    lastLapDebtLines: string[] | undefined;
    // lastSplitFiles: string[];
    // A long file gets one split lap. A tried file that is still long is skipped and reported one time.
    triedSplitFiles: string[];
    reportedSplitFiles: string[];
    lastFailingTests: string[] | undefined;
    loadableFiles: string[];
    // Each phase has its own lap limit. A return to a phase goes on from its count.
    phaseLapCounts: Partial<Record<DebtPhase, number>>;
    // A file with a function that cannot be renamed gets no more work and is reported one time.
    failedRenameFiles: string[];
    reportedRenameFiles: string[];
    // The test guard put these files back. They get no more work in this run.
    putBackFiles: string[];
}

export function createEmptyLapState(): LapState {
    return { lapCount: 0, nextPhase: LapPhase.Rename, lastLapDebtLines: undefined, triedSplitFiles: [], reportedSplitFiles: [], lastFailingTests: undefined, loadableFiles: [], phaseLapCounts: {}, failedRenameFiles: [], reportedRenameFiles: [], putBackFiles: [] };
}

function getLapStatePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/laps.json`;
}

export function readLapState(projectTop: string): LapState {
    const statePath = getLapStatePath(projectTop);
    const hasState = existsSync(statePath);
    if (!hasState) {
        const { splitFiles, renameFiles } = readGivenUpFiles(projectTop);
        return { ...createEmptyLapState(), triedSplitFiles: splitFiles, failedRenameFiles: renameFiles };
    }
    return JSON.parse(readFileSync(statePath, "utf8")) as LapState;
}

export function writeLapState(projectTop: string, state: LapState): void {
    const statePath = getLapStatePath(projectTop);
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, JSON.stringify(state));
}

export function addPutBackFiles(projectTop: string, filePaths: string[]): void {
    const hasFiles = filePaths.length > 0;
    if (!hasFiles)
        return;
    const state = readLapState(projectTop);
    writeLapState(projectTop, { ...state, putBackFiles: [...new Set([...state.putBackFiles, ...filePaths])] });
}

function getTypeBaselinePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/typeBaseline.json`;
}

// The key has no file and no line, so a code split keeps the same key.
export function formatTypeErrorKey({ code, message }: TypeCheckError): string {
    return `${code}: ${message}`;
}

export function writeTypeBaseline(projectTop: string, typeErrors: TypeCheckError[]): void {
    const baselineKeys: string[] = [];
    for (const typeError of typeErrors)
        baselineKeys.push(formatTypeErrorKey(typeError));
    const baselinePath = getTypeBaselinePath(projectTop);
    mkdirSync(dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, JSON.stringify(baselineKeys));
}

export function readTypeBaseline(projectTop: string): string[] {
    return JSON.parse(readFileSync(getTypeBaselinePath(projectTop), "utf8")) as string[];
}

interface GivenUpFiles {
    splitFiles: string[];
    renameFiles: string[];
}

// Long files that had a split try, and files that cannot be renamed. Lists stay after a run.
function getGivenUpPath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/givenUp.json`;
}

function readGivenUpFiles(projectTop: string): GivenUpFiles {
    const givenUpPath = getGivenUpPath(projectTop);
    const hasList = existsSync(givenUpPath);
    return hasList ? JSON.parse(readFileSync(givenUpPath, "utf8")) as GivenUpFiles : { splitFiles: [], renameFiles: [] };
}

function writeGivenUpLists(projectTop: string, givenUpFiles: GivenUpFiles): void {
    const givenUpPath = getGivenUpPath(projectTop);
    mkdirSync(dirname(givenUpPath), { recursive: true });
    writeFileSync(givenUpPath, JSON.stringify(givenUpFiles));
}

function writeGivenUpFiles(projectTop: string): void {
    const { triedSplitFiles, failedRenameFiles } = readLapState(projectTop);
    writeGivenUpLists(projectTop, { splitFiles: triedSplitFiles, renameFiles: failedRenameFiles });
}

// A full run clears both lists. A split or names command clears its own. Others keep both.
export function removeGivenUpFiles(projectTop: string, onlyPhase?: DebtPhase): void {
    const isFullRun = onlyPhase === undefined;
    if (isFullRun) {
        rmSync(getGivenUpPath(projectTop), { force: true });
        return;
    }
    const givenUpFiles = readGivenUpFiles(projectTop);
    if (onlyPhase === DebtPhase.Split)
        writeGivenUpLists(projectTop, { ...givenUpFiles, splitFiles: [] });
    if (onlyPhase === DebtPhase.Names)
        writeGivenUpLists(projectTop, { ...givenUpFiles, renameFiles: [] });
}
*/

// The file texts from before the lap work: testGuard.ts compares with them.
export function getTestSnapshotPath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/testSnapshot.json`;
}

export function removeLapState(projectTop: string): void {
    // writeGivenUpFiles(projectTop);
    rmSync(getTestSnapshotPath(projectTop), { force: true });
    // rmSync(getLapStatePath(projectTop), { force: true });
    // rmSync(getTypeBaselinePath(projectTop), { force: true });
    rmSync(getRunStatePath(projectTop), { force: true });
    rmSync(getStartTestsPath(projectTop), { force: true });
}
