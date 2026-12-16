// The box of one lap: debt that a box could not repair is set aside. The retry is after a passing suite.
// removeLines, listBoxLines and createBoxWork are in cycleItems.ts.
// import { createBoxWork, listReturnedLines, removeLines } from "./cycleItems.ts";
import { createBoxWork, getCycleReason, removeLines } from "./cycleItems.ts";
import { DebtKind } from "./debtKinds.ts";
import { createEmptyDebt, isDebtPresent, type RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";

export interface LapWork {
    block: SketchBlock;
    // The debt that the box works on.
    debt: RunDebt;
    // Why the run stops with debt left.
    reason?: string;
}

export function getDebtFile(debtLine: string): string {
    return debtLine.slice(0, debtLine.indexOf(": "));
}

function filterKeptLines(lines: string[], keptLines: string[]): string[] {
    return removeLines(lines, removeLines(lines, keptLines));
}

// The lines of the last box that are still there. Lines it did not hand out do not count.
function listKeptBoxLines(lastBox: NonNullable<RunState["lastBox"]>, currentLines: string[]): string[] {
    const notHandedLines = removeLines(lastBox.debtLines, lastBox.lines);
    const linesOfBoxOrNew = removeLines(currentLines, notHandedLines);
    return filterKeptLines(lastBox.lines, linesOfBoxOrNew);
}

// // The names of the last box are stuck when all of them are still there.
// export function isEveryLineStuck(lines: string[], state: RunState): boolean {
//     const stuckLines = [...state.stuckLines];
//     const lastLines = state.lastBox?.lines ?? [];
//     const isKeptBox = removeLines(lastLines, lines).length === 0;
//     if (isKeptBox)
//         stuckLines.push(...lastLines);
//     return removeLines(lines, stuckLines).length === 0;
// }
// The names of the last box that are still there are stuck.
export function isEveryLineStuck(lines: string[], state: RunState): boolean {
    const stuckLines = [...state.stuckLines];
    const { lastBox } = state;
    if (lastBox !== undefined)
        stuckLines.push(...removeLines(listKeptBoxLines(lastBox, lines), stuckLines));
    return removeLines(lines, stuckLines).length === 0;
}

// A line of the box that just ran, still there after the box, is stuck at once.
function markStuckLines(state: RunState, currentLines: string[]): void {
    const { lastBox } = state;
    if (lastBox === undefined)
        return;
    const keptLines = listKeptBoxLines(lastBox, currentLines);
    state.stuckLines.push(...removeLines(keptLines, state.stuckLines));
}

// Out of use: the retry is no longer inside the debt loop.
// // A retry that removed debt gives each stuck item a new try. A retry that brought a cycle back does not.
// function applyRetryResult(state: RunState, currentLines: string[], linesBefore: string[]): void {
//     const returnedLines = listReturnedLines(state.boxShapes, linesBefore, currentLines);
//     const hasReturnedLines = returnedLines.length > 0;
//     if (!hasReturnedLines) {
//         state.retriedLines = [];
//         return;
//     }
//     state.cycleLines.push(...returnedLines);
//     state.stuckLines.push(...returnedLines);
//     state.retriedLines.push(...returnedLines);
// }

// A file stays open while one of its lines is not stuck. Its helper reads all lines.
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

// Out of use: the retry is no longer inside the debt loop.
// // The first kind with a stuck line that had no new try.
// function createRetryDebt(debt: RunDebt, state: RunState): RunDebt {
//     const retryDebt = createEmptyDebt();
//     for (const kind of Object.values(DebtKind)) {
//         const lines = removeLines(debt[kind], state.retriedLines);
//         const hasLines = lines.length > 0;
//         if (!hasLines)
//             continue;
//         retryDebt[kind] = lines;
//         state.retriedLines.push(...lines);
//         break;
//     }
//     return retryDebt;
// }

// With no open debt the loop exits. A repeated lap gives no box.
function selectBoxWork(state: RunState, debt: RunDebt): LapWork | undefined {
    const openDebt = createOpenDebt(debt, state.stuckLines);
    const hasOpenDebt = isDebtPresent(openDebt);
    if (!hasOpenDebt)
        return { block: SketchBlock.B_EXIT_DEBT_FIXING_LOOP, debt: openDebt, reason: getCycleReason(state, debt) };
    return createBoxWork(state, debt, openDebt);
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
    // A repeated lap sets lines aside, so each new try has less work and the loop ends.
    let work = selectBoxWork(state, debt);
    while (work === undefined)
        work = selectBoxWork(state, debt);
    return work;
}

export function listStuckItems(debt: RunDebt, stuckLines: string[]): string[] {
    const stuckItems: string[] = [];
    for (const kind of Object.values(DebtKind)) {
        for (const line of filterKeptLines(debt[kind], stuckLines))
            stuckItems.push(`${kind}: ${line}`);
    }
    return stuckItems;
}
