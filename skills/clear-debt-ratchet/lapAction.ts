// Picks the one action of a lap call. A lap has the phases rename, values and fix.
import type { LapState } from "./lapState.ts";
import { listDebtMessages } from "./debtLines.ts";


export enum LapPhase {
    Rename = "rename",
    Values = "values",
    Fix = "fix",
}

export enum LapActionName {
    Done = "done",
    Stop = "stop",
    Split = "split",
    Rename = "rename",
    Values = "values",
    Fix = "fix",
    Limit = "limit",
    NameFiles = "nameFiles",
}

export interface LapFacts {
    total: number;
    splitFiles: string[];
    debtLines: string[];
    hasRenames: boolean;
    hasValueJobs: boolean;
}

export interface LapChoice {
    action: LapActionName;
    reason: string;
    isLapStart: boolean;
}


export function getMaxLapCount(): number {
    return 10;
}

function isSameList(first: string[], second: string[]): boolean {
    return JSON.stringify([...first].sort()) === JSON.stringify([...second].sort());
}

function selectSplitLapAction(splitFiles: string[], state: LapState): LapChoice {
    const isSameSplit = isSameList(state.lastSplitFiles, splitFiles);
    if (isSameSplit)
        return { action: LapActionName.Stop, reason: "the split lap changed nothing", isLapStart: false };
    return { action: LapActionName.Split, reason: "", isLapStart: false };
}

function selectValuesOrFixAction(facts: LapFacts, isLapStart: boolean): LapChoice {
    if (facts.hasValueJobs)
        return { action: LapActionName.Values, reason: "", isLapStart };
    return { action: LapActionName.Fix, reason: "", isLapStart };
}

// First the files and messages, then the line numbers: moved debt gets one more lap.
function isSameDebtAsLastLap(lastDebtLines: string[], debtLines: string[]): boolean {
    const isSameEntries = isSameList(listDebtMessages(lastDebtLines), listDebtMessages(debtLines));
    if (isSameEntries) {
        const isSameLineNumbers = isSameList(lastDebtLines, debtLines);
        if (isSameLineNumbers)
            return true;
    }
    return false;
}

function selectLapStartAction(facts: LapFacts, state: LapState): LapChoice {
    const maxLapCount = getMaxLapCount();
    if (state.lapCount >= maxLapCount)
        return { action: LapActionName.Limit, reason: `the loop already started ${maxLapCount} laps`, isLapStart: false };
    if (state.lastLapDebtLines !== undefined) {
        const isSameDebt = isSameDebtAsLastLap(state.lastLapDebtLines, facts.debtLines);
        if (isSameDebt)
            return { action: LapActionName.Stop, reason: "the debt list is the same as at the start of the last lap", isLapStart: false };
    }
    if (facts.hasRenames)
        return { action: LapActionName.Rename, reason: "", isLapStart: true };
    return selectValuesOrFixAction(facts, true);
}



export function selectLapAction(facts: LapFacts, state: LapState): LapChoice {
    if (facts.total === 0)
        return { action: LapActionName.Done, reason: "", isLapStart: false };
    if (facts.splitFiles.length > 0)
        return selectSplitLapAction(facts.splitFiles, state);
    if (state.nextPhase === LapPhase.Rename)
        return selectLapStartAction(facts, state);
    if (state.nextPhase === LapPhase.Values)
        return selectValuesOrFixAction(facts, false);
    return { action: LapActionName.Fix, reason: "", isLapStart: false };
}
