// Picks the one action of a lap call. A lap works on the first debt phase that has debt.
/* Out of use: S_TURN_OFF_OLD. Only LapActionName below stays live.
import type { LapState } from "./lapState.ts";
import { listDebtMessages } from "./debtLines.ts";
import { isNeverSplitFile, listUnreportedSkippedFiles, listUntriedSplitFiles } from "./longFileLists.ts";
import { DebtPhase, formatEarlierPhaseReason, formatNoProgressReason, isEarlierPhase, listPhaseLines, selectDebtPhase } from "./debtPhases.ts";


export enum LapPhase {
    Rename = "rename",
    Values = "values",
    Fix = "fix",
}
*/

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

/* Out of use: S_TURN_OFF_OLD.
export interface LapFacts {
    total: number;
    splitFiles: string[];
    debtLines: string[];
    hasRenames: boolean;
    hasValueJobs: boolean;
    testFormLines: string[];
    renameLines: string[];
    hasRestWork: boolean;
}

export interface LapChoice {
    action: LapActionName;
    reason: string;
    isLapStart: boolean;
    phase?: DebtPhase;
}

export function getMaxLapCount(): number {
    return 10;
}

function isSameList(first: string[], second: string[]): boolean {
    return JSON.stringify([...first].sort()) === JSON.stringify([...second].sort());
}

// Out of use: a long file that stays long is skipped, it does not stop the loop.
// function selectSplitLapAction(splitFiles: string[], state: LapState): LapChoice {
//     const isSameSplit = isSameList(state.lastSplitFiles, splitFiles);
//     if (isSameSplit)
//         return { action: LapActionName.Stop, reason: "the split lap changed nothing", isLapStart: false };
//     return { action: LapActionName.Split, reason: "", isLapStart: false };
// }

// The long file lists moved to longFileLists.ts. Other files still import them from here.
export { isNeverSplitFile, listUnreportedSkippedFiles, listUntriedSplitFiles };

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

function selectPhaseAction(phase: DebtPhase, facts: LapFacts): LapChoice {
    if (phase === DebtPhase.Names)
        return { action: LapActionName.Rename, reason: "", isLapStart: true, phase };
    if (phase === DebtPhase.Rest)
        return { ...selectValuesOrFixAction(facts, true), phase };
    return { action: LapActionName.Fix, reason: "", isLapStart: true, phase };
}

function selectLapStartAction(phase: DebtPhase, facts: LapFacts, state: LapState): LapChoice {
    const maxLapCount = getMaxLapCount();
    const phaseLapCount = state.phaseLapCounts[phase] ?? 0;
    if (phaseLapCount >= maxLapCount)
        return { action: LapActionName.Limit, reason: `the ${phase} phase already started ${maxLapCount} laps`, isLapStart: false, phase };
    if (state.lastLapDebtLines !== undefined) {
        const phaseLines = listPhaseLines(phase, facts);
        const isSameDebt = isSameDebtAsLastLap(state.lastLapDebtLines, phaseLines);
        if (isSameDebt)
            return { action: LapActionName.Stop, reason: formatNoProgressReason(phase, phaseLines), isLapStart: false, phase };
    }
    return selectPhaseAction(phase, facts);
}

// A phase command ends when its phase is not the first phase with debt.
function selectOtherPhaseEnd(phase: DebtPhase, onlyPhase: DebtPhase, facts: LapFacts, untriedSplitFiles: string[]): LapChoice {
    const isEarlier = isEarlierPhase(phase, onlyPhase);
    if (isEarlier)
        return { action: LapActionName.Stop, reason: formatEarlierPhaseReason(phase, facts, untriedSplitFiles), isLapStart: false, phase };
    return { action: LapActionName.Done, reason: `the ${onlyPhase} phase has no debt`, isLapStart: false };
}

function selectLoopEnd(facts: LapFacts, untriedSplitFiles: string[], onlyPhase: DebtPhase | undefined): LapChoice | undefined {
    const phase = selectDebtPhase(facts, untriedSplitFiles);
    if (facts.total === 0)
        return { action: LapActionName.Done, reason: "", isLapStart: false };
    if (phase === undefined)
        return { action: LapActionName.Done, reason: "only the files that are left for you have debt", isLapStart: false };
    if (onlyPhase !== undefined) {
        if (phase !== onlyPhase)
            return selectOtherPhaseEnd(phase, onlyPhase, facts, untriedSplitFiles);
    }
    return undefined;
}

export function selectLapAction(facts: LapFacts, state: LapState, onlyPhase?: DebtPhase): LapChoice {
    // if (facts.splitFiles.length > 0)
    //     return selectSplitLapAction(facts.splitFiles, state);
    const untriedSplitFiles = listUntriedSplitFiles(facts.splitFiles, state);
    const loopEnd = selectLoopEnd(facts, untriedSplitFiles, onlyPhase);
    if (loopEnd !== undefined)
        return loopEnd;
    const phase = selectDebtPhase(facts, untriedSplitFiles)!;
    if (phase === DebtPhase.Split)
        return { action: LapActionName.Split, reason: "", isLapStart: false, phase };
    // The values lap of the rest phase is done: its fix lap is next.
    if (phase === DebtPhase.Rest) {
        if (state.nextPhase === LapPhase.Fix)
            return { action: LapActionName.Fix, reason: "", isLapStart: false, phase };
    }
    return selectLapStartAction(phase, facts, state);
}
*/
