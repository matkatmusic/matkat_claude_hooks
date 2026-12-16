// The box of a lap, and the cycle check: boxes that undo each other bring the same debt back.
import { DebtKind } from "./debtKinds.ts";
// import { createEmptyDebt, formatDebtKey, isDebtPresent, type RunDebt } from "./runDebt.ts";
import { createEmptyDebt, formatDebtKey, type RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { selectFixBlock } from "./selectDebtBlock.ts";
// import { SketchBlock } from "./sketchBlock.ts";
import type { LapWork } from "./stuckItems.ts";

// A place line holds a line number (":12: "). The number moves when an agent edits the file.
export function formatLineWithoutPlaceNumber(debtLine: string): string {
    return debtLine.replace(/:\d+(?=: )/, "");
}

function countLineKeys(lines: string[]): Map<string, number> {
    const lineCounts = new Map<string, number>();
    for (const line of lines) {
        const lineKey = formatLineWithoutPlaceNumber(line);
        lineCounts.set(lineKey, (lineCounts.get(lineKey) ?? 0) + 1);
    }
    return lineCounts;
}

// Equal lines are counted. Only the place number can differ: a changed count is another line.
export function removeLines(lines: string[], takenLines: string[]): string[] {
    const takenCounts = countLineKeys(takenLines);
    const restLines: string[] = [];
    for (const line of lines) {
        const lineKey = formatLineWithoutPlaceNumber(line);
        const takenCount = takenCounts.get(lineKey) ?? 0;
        if (takenCount > 0)
            takenCounts.set(lineKey, takenCount - 1);
        else
            restLines.push(line);
    }
    return restLines;
}

// A line with no count and no line number of a place.
export function formatLineShape(debtLine: string): string {
    return debtLine.replace(/:\d+(?=: )|(?<=: .*)\b\d+\b/g, "#");
}

function formatLineShapes(lines: string[]): string[] {
    const shapes: string[] = [];
    for (const line of lines)
        shapes.push(formatLineShape(line));
    return shapes;
}

function formatShapeKey(debt: RunDebt): string {
    const shapeDebt = createEmptyDebt();
    shapeDebt.other = formatLineShapes(Object.values(debt).flat());
    return formatDebtKey(shapeDebt);
}

// With other numbers a lap repeats only after a different lap, so a file that only shrinks goes on.
function isRepeatedLap(state: RunState, lapKey: string, shapeKey: string): boolean {
    const isSameLap = state.debtKeys.includes(lapKey);
    if (isSameLap)
        return true;
    const isNewShape = !state.shapeKeys.includes(shapeKey);
    if (isNewShape)
        return false;
    return state.shapeKeys.at(-1) !== shapeKey;
}

// The lines that had no box yet.
export function listUnboxedLines(boxShapes: string[], lines: string[]): string[] {
    const unboxedLines: string[] = [];
    for (const line of lines) {
        const hadBox = boxShapes.includes(formatLineShape(line));
        if (!hadBox)
            unboxedLines.push(line);
    }
    return unboxedLines;
}

// Out of use: the retry is no longer inside the debt loop.
// // The lines that are new after a retry, but that a box had removed before.
// export function listReturnedLines(boxShapes: string[], linesBefore: string[], currentLines: string[]): string[] {
//     const shapesBefore = formatLineShapes(linesBefore);
//     const returnedLines: string[] = [];
//     for (const line of currentLines) {
//         const shape = formatLineShape(line);
//         const wasBefore = shapesBefore.includes(shape);
//         if (wasBefore)
//             continue;
//         const hadBox = boxShapes.includes(shape);
//         if (hadBox)
//             returnedLines.push(line);
//     }
//     return returnedLines;
// }

// The type errors have the other-debt box, so the lines of that box are of both kinds.
// function listFirstKindLines(debt: RunDebt): string[] {
export function listBoxLines(debt: RunDebt): string[] {
    for (const kind of Object.values(DebtKind)) {
        const hasDebtOfKind = debt[kind].length > 0;
        const isTypeKind = kind === DebtKind.TypeError;
        if (hasDebtOfKind)
            // return debt[kind];
            return isTypeKind ? [...debt.typeError, ...debt.other] : debt[kind];
    }
    return [];
}

// False when the lap repeats. Else the lap is remembered.
// function addNewLap(state: RunState, debt: RunDebt, workDebt: RunDebt, isRetry: boolean): boolean {
function addNewLap(state: RunState, debt: RunDebt, workDebt: RunDebt): boolean {
    // const lapKey = `${isRetry}:${formatDebtKey(debt)}:${formatDebtKey(workDebt)}`;
    // const shapeKey = `${isRetry}:${formatShapeKey(debt)}:${formatShapeKey(workDebt)}`;
    const lapKey = `${formatDebtKey(debt)}:${formatDebtKey(workDebt)}`;
    const shapeKey = `${formatShapeKey(debt)}:${formatShapeKey(workDebt)}`;
    const isRepeated = isRepeatedLap(state, lapKey, shapeKey);
    if (isRepeated)
        return false;
    state.debtKeys.push(lapKey);
    state.shapeKeys.push(shapeKey);
    return true;
}

export function getCycleReason(state: RunState, debt: RunDebt): string | undefined {
    const debtLines = Object.values(debt).flat();
    const hasCycleLine = removeLines(debtLines, state.cycleLines).length < debtLines.length;
    return hasCycleLine ? "Some debt came back after a box removed it: two boxes undo each other. The run set it aside as stuck." : undefined;
}

/* Out of use: a repeated lap stopped the whole run, and no item was set aside.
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
*/
// A repeated lap does not stop the run: its first kind is set aside, and the caller selects again.
// export function createBoxWork(state: RunState, debt: RunDebt, workDebt: RunDebt, isRetry: boolean): LapWork | undefined {
//     const hasNoWork = !isDebtPresent(workDebt);
//     if (hasNoWork)
//         return { block: SketchBlock.B_STOP_NO_DEBT_REMOVED, debt: workDebt, reason: getCycleReason(state, debt) };
//     const boxLines = listBoxLines(workDebt);
//     const isNewLap = addNewLap(state, debt, workDebt, isRetry);
//     if (!isNewLap) {
//         state.cycleLines.push(...boxLines);
//         state.stuckLines.push(...removeLines(boxLines, state.stuckLines));
//         return undefined;
//     }
//     state.boxShapes.push(...formatLineShapes(boxLines));
//     state.lastBox = { lines: boxLines, isRetry, debtLines: Object.values(debt).flat() };
//     return { block: selectFixBlock(workDebt), debt: workDebt };
// }
// The caller gives open debt only. The launcher can narrow lastBox.lines to the lines that the box hands out.
export function createBoxWork(state: RunState, debt: RunDebt, workDebt: RunDebt): LapWork | undefined {
    const boxLines = listBoxLines(workDebt);
    const isNewLap = addNewLap(state, debt, workDebt);
    if (!isNewLap) {
        state.cycleLines.push(...boxLines);
        state.stuckLines.push(...removeLines(boxLines, state.stuckLines));
        return undefined;
    }
    state.boxShapes.push(...formatLineShapes(boxLines));
    state.lastBox = { lines: boxLines, debtLines: Object.values(debt).flat() };
    return { block: selectFixBlock(workDebt), debt: workDebt };
}
