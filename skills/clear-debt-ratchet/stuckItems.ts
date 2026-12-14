// The box of one lap: debt that a box could not repair waits, then gets one more try.
import { DebtKind } from "./debtKinds.ts";
import { createEmptyDebt, formatDebtKey, isDebtPresent, type RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { selectFixBlock } from "./selectDebtBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";

export interface LapWork {
    block: SketchBlock;
    // The debt that the box works on.
    debt: RunDebt;
}

export function getDebtFile(debtLine: string): string {
    return debtLine.slice(0, debtLine.indexOf(": "));
}

// A file can hold the same line two times, so the count of each line matters.
export function removeLines(lines: string[], takenLines: string[]): string[] {
    const takenCounts = new Map<string, number>();
    for (const line of takenLines)
        takenCounts.set(line, (takenCounts.get(line) ?? 0) + 1);
    const restLines: string[] = [];
    for (const line of lines) {
        const takenCount = takenCounts.get(line) ?? 0;
        if (takenCount > 0)
            takenCounts.set(line, takenCount - 1);
        else
            restLines.push(line);
    }
    return restLines;
}

function filterKeptLines(lines: string[], keptLines: string[]): string[] {
    return removeLines(lines, removeLines(lines, keptLines));
}

// The names of the last box are stuck when all of them are still there.
export function isEveryLineStuck(lines: string[], state: RunState): boolean {
    const stuckLines = [...state.stuckLines];
    const lastLines = state.lastBox?.lines ?? [];
    const isKeptBox = removeLines(lastLines, lines).length === 0;
    if (isKeptBox)
        stuckLines.push(...lastLines);
    return removeLines(lines, stuckLines).length === 0;
}

function markStuckLines(state: RunState, currentLines: string[]): void {
    const { lastBox } = state;
    if (lastBox === undefined)
        return;
    const hasRemovedDebt = removeLines(lastBox.lines, currentLines).length > 0;
    if (!hasRemovedDebt) {
        state.stuckLines.push(...removeLines(lastBox.lines, state.stuckLines));
        return;
    }
    if (lastBox.isRetry)
        state.retriedLines = [];
}

// A file of a kind stays open while one of its lines is not stuck: its helper reads all of them.
function listOpenLines(lines: string[], stuckLines: string[]): string[] {
    const openFiles = new Set<string>();
    for (const line of removeLines(lines, stuckLines))
        openFiles.add(getDebtFile(line));
    const openLines: string[] = [];
    for (const line of lines) {
        const isOfOpenFile = openFiles.has(getDebtFile(line));
        if (isOfOpenFile)
            openLines.push(line);
    }
    return openLines;
}

function createOpenDebt(debt: RunDebt, stuckLines: string[]): RunDebt {
    const openDebt = createEmptyDebt();
    for (const kind of Object.values(DebtKind))
        openDebt[kind] = listOpenLines(debt[kind], stuckLines);
    return openDebt;
}

// The first kind with a stuck line that had no new try.
function createRetryDebt(debt: RunDebt, state: RunState): RunDebt {
    const retryDebt = createEmptyDebt();
    for (const kind of Object.values(DebtKind)) {
        const lines = removeLines(debt[kind], state.retriedLines);
        const hasLines = lines.length > 0;
        if (!hasLines)
            continue;
        retryDebt[kind] = lines;
        state.retriedLines.push(...lines);
        break;
    }
    return retryDebt;
}

function listFirstKindLines(debt: RunDebt): string[] {
    for (const kind of Object.values(DebtKind)) {
        const hasDebtOfKind = debt[kind].length > 0;
        if (hasDebtOfKind)
            return debt[kind];
    }
    return [];
}

// The same debt with the same work is the same lap: it does not run two times.
function createBoxWork(state: RunState, debt: RunDebt, workDebt: RunDebt, isRetry: boolean): LapWork {
    const lapKey = `${isRetry}:${formatDebtKey(debt)}:${formatDebtKey(workDebt)}`;
    const hasNoWork = !isDebtPresent(workDebt);
    const isRepeatedLap = state.debtKeys.includes(lapKey);
    const isStop = hasNoWork || isRepeatedLap;
    if (isStop)
        return { block: SketchBlock.B_STOP_NO_DEBT_REMOVED, debt: workDebt };
    state.debtKeys.push(lapKey);
    state.lastBox = { lines: listFirstKindLines(workDebt), isRetry };
    return { block: selectFixBlock(workDebt), debt: workDebt };
}

export function selectLapWork(debt: RunDebt, state: RunState, isNameScan: boolean): LapWork {
    const currentLines = Object.values(debt).flat();
    markStuckLines(state, currentLines);
    // A scan of the file names does not see the other debt, so it repairs no stuck line.
    if (!isNameScan)
        state.stuckLines = filterKeptLines(state.stuckLines, currentLines);
    state.lastBox = undefined;
    const hasDebt = isDebtPresent(debt);
    if (!hasDebt)
        return { block: SketchBlock.B_EXIT_DEBT_FIXING_LOOP, debt };
    const openDebt = createOpenDebt(debt, state.stuckLines);
    const hasOpenDebt = isDebtPresent(openDebt);
    if (hasOpenDebt)
        return createBoxWork(state, debt, openDebt, false);
    return createBoxWork(state, debt, createRetryDebt(debt, state), true);
}

export function listStuckItems(debt: RunDebt, stuckLines: string[]): string[] {
    const stuckItems: string[] = [];
    for (const kind of Object.values(DebtKind)) {
        for (const line of filterKeptLines(debt[kind], stuckLines))
            stuckItems.push(`${kind}: ${line}`);
    }
    return stuckItems;
}
