import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
// import type { LapRecord } from "./lapAction.ts";
import { LapPhase } from "./lapAction.ts";

export interface LapState {
    // laps: LapRecord[];
    lapCount: number;
    // The rename phase means: the next call starts a new lap.
    nextPhase: LapPhase;
    lastLapDebtLines: string[] | undefined;
    lastSplitFiles: string[];
    lastFailingTests: string[] | undefined;
    loadableFiles: string[];
}

export function createEmptyLapState(): LapState {
    return { lapCount: 0, nextPhase: LapPhase.Rename, lastLapDebtLines: undefined, lastSplitFiles: [], lastFailingTests: undefined, loadableFiles: [] };
}

function getLapStatePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/laps.json`;
}

export function readLapState(projectTop: string): LapState {
    const statePath = getLapStatePath(projectTop);
    const hasState = existsSync(statePath);
    if (!hasState)
        // return { laps: [], loadableFiles: [] };
        return createEmptyLapState();
    return JSON.parse(readFileSync(statePath, "utf8")) as LapState;
}

export function writeLapState(projectTop: string, state: LapState): void {
    const statePath = getLapStatePath(projectTop);
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, JSON.stringify(state));
}

export function removeLapState(projectTop: string): void {
    rmSync(getLapStatePath(projectTop), { force: true });
}
