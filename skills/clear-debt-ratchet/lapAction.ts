export enum LapKind {
    Split = "split",
    Fix = "fix",
}

export interface LapRecord {
    kind: LapKind;
    total: number;
    splitFiles: string[];
}

export enum LapActionName {
    Done = "done",
    Stop = "stop",
    Split = "split",
    Fix = "fix",
}

interface LapAction {
    action: LapActionName;
    reason: string;
}

function isSameFileList(first: string[], second: string[]): boolean {
    return JSON.stringify([...first].sort()) === JSON.stringify([...second].sort());
}

function selectSplitLapAction(splitFiles: string[], previousLaps: LapRecord[]): LapAction {
    const lastLap = previousLaps.at(-1);
    if (lastLap?.kind === LapKind.Split) {
        const isSameSplit = isSameFileList(lastLap.splitFiles, splitFiles);
        if (isSameSplit)
            return { action: LapActionName.Stop, reason: "the split lap changed nothing" };
    }
    return { action: LapActionName.Split, reason: "" };
}

function findLastFixLap(previousLaps: LapRecord[]): LapRecord | undefined {
    let lastFixLap: LapRecord | undefined = undefined;
    for (const lap of previousLaps) {
        const isFixLap = lap.kind === LapKind.Fix;
        if (isFixLap)
            lastFixLap = lap;
    }
    return lastFixLap;
}

function selectFixLapAction(total: number, previousLaps: LapRecord[]): LapAction {
    const lastFixLap = findLastFixLap(previousLaps);
    if (lastFixLap) {
        if (total >= lastFixLap.total)
            return { action: LapActionName.Stop, reason: "the fix lap removed no debt" };
    }
    return { action: LapActionName.Fix, reason: "" };
}

export function selectLapAction(total: number, splitFiles: string[], previousLaps: LapRecord[]): LapAction {
    if (total === 0)
        return { action: LapActionName.Done, reason: "" };
    if (splitFiles.length > 0)
        return selectSplitLapAction(splitFiles, previousLaps);
    return selectFixLapAction(total, previousLaps);
}
