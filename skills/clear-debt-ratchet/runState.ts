// The memory of one whole run: the stop rules and the code change question read it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";

export interface RunState {
    lapCount: number;
    debtKeys: string[];
    // The failing tests of each failed suite run of the whole run.
    suiteFailKeys: string[];
    // The failing tests of the failed suite run and of each rerun after it.
    rerunFailKeys: string[];
    // hasFoundDebt: boolean;
    startFileHashes: Record<string, string>;
    // suiteFileHashes: Record<string, string> | undefined;
    loadableFiles: string[];
    // The answer of the latest lap with a box, so a second scan of that call gives it again.
    lastLap?: { callNumber: number; answer: object };
    // The debt lines that a box could not repair. Only the retry empties them.
    stuckLines: string[];
    // retriedLines: string[];
    // The stuck lines had their one retry.
    hasRetried: boolean;
    // lines: what the box hands out. debtLines: all debt at the time of the box.
    lastBox?: { lines: string[]; debtLines: string[] };
    // The laps and the lines of each box without their numbers, to find a cycle.
    shapeKeys: string[];
    boxShapes: string[];
    // The lines that the cycle rule set aside.
    cycleLines: string[];
    // lastBox?: { lines: string[]; isRetry: boolean; debtLines: string[] };
}

export function createEmptyRunState(): RunState {
    // return { lapCount: 0, debtKeys: [], suiteFailKeys: [], rerunFailKeys: [], hasFoundDebt: false, startFileHashes: {}, suiteFileHashes: undefined, loadableFiles: [], stuckLines: [], retriedLines: [], shapeKeys: [], boxShapes: [], cycleLines: [] };
    return { lapCount: 0, debtKeys: [], suiteFailKeys: [], rerunFailKeys: [], startFileHashes: {}, loadableFiles: [], stuckLines: [], hasRetried: false, shapeKeys: [], boxShapes: [], cycleLines: [] };
}

// A new debt loop starts with empty lists, so an old lap does not count as a repeat.
export function resetDebtLoopLists(state: RunState): void {
    state.debtKeys = [];
    state.shapeKeys = [];
    state.boxShapes = [];
    state.cycleLines = [];
    state.lastBox = undefined;
}

export function getRunStatePath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/run.json`;
}

export function getStartTestsPath(projectTop: string): string {
    return `${dirname(getFixWorkflowCopyPath(projectTop))}/runStartTests.json`;
}

export function readRunState(projectTop: string): RunState {
    const statePath = getRunStatePath(projectTop);
    const hasState = existsSync(statePath);
    if (!hasState)
        return createEmptyRunState();
    return JSON.parse(readFileSync(statePath, "utf8")) as RunState;
}

export function writeRunState(projectTop: string, state: RunState): void {
    const statePath = getRunStatePath(projectTop);
    mkdirSync(dirname(statePath), { recursive: true });
    writeFileSync(statePath, JSON.stringify(state));
}
