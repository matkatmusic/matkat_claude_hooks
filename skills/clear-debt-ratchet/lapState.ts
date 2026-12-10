import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { LapPhase } from "./lapAction.ts";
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
}

export function createEmptyLapState(): LapState {
    return { lapCount: 0, nextPhase: LapPhase.Rename, lastLapDebtLines: undefined, triedSplitFiles: [], reportedSplitFiles: [], lastFailingTests: undefined, loadableFiles: [] };
}

function getLapStatePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/laps.json`;
}

export function readLapState(projectTop: string): LapState {
    const statePath = getLapStatePath(projectTop);
    const hasState = existsSync(statePath);
    if (!hasState)
        return createEmptyLapState();
    return JSON.parse(readFileSync(statePath, "utf8")) as LapState;
}

export function writeLapState(projectTop: string, state: LapState): void {
    const statePath = getLapStatePath(projectTop);
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, JSON.stringify(state));
}

function getTypeBaselinePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/typeBaseline.json`;
}

// The key holds no file and no line: a split moves code, and the same error then shows in the new file.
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

export function removeLapState(projectTop: string): void {
    rmSync(getLapStatePath(projectTop), { force: true });
    rmSync(getTypeBaselinePath(projectTop), { force: true });
}
