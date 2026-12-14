// The memory of one whole run: the stop rules and the code change question read it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";

export interface RunState {
    lapCount: number;
    debtKeys: string[];
    suiteFailKeys: string[];
    rerunFailKeys: string[];
    hasFoundDebt: boolean;
    startFileHashes: Record<string, string>;
    suiteFileHashes: Record<string, string> | undefined;
    loadableFiles: string[];
    // The answer of the latest lap with a box, so a second scan of that call gives it again.
    lastLap?: { callNumber: number; answer: object };
    // The debt lines that a box could not repair, and those that had their new try.
    stuckLines: string[];
    retriedLines: string[];
    // debtLines: all the debt at the time of the box.
    lastBox?: { lines: string[]; isRetry: boolean; debtLines: string[] };
    // The laps and the lines of each box without their numbers, to find a cycle.
    shapeKeys: string[];
    boxShapes: string[];
    // The lines that the cycle rule set aside.
    cycleLines: string[];
}

export function createEmptyRunState(): RunState {
    return { lapCount: 0, debtKeys: [], suiteFailKeys: [], rerunFailKeys: [], hasFoundDebt: false, startFileHashes: {}, suiteFileHashes: undefined, loadableFiles: [], stuckLines: [], retriedLines: [], shapeKeys: [], boxShapes: [], cycleLines: [] };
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
