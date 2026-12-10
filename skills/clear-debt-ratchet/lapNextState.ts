// The lap state to store after an action.
import { LapActionName, LapPhase, listUnreportedSkippedFiles, listUntriedSplitFiles, type LapChoice, type LapFacts } from "./lapAction.ts";
import type { LapState } from "./lapState.ts";

function getPhaseAfter(action: LapActionName): LapPhase {
    if (action === LapActionName.Rename)
        return LapPhase.Values;
    if (action === LapActionName.Values)
        return LapPhase.Fix;
    // Fix ends the lap. Done, stop and limit end the loop.
    return LapPhase.Rename;
}

export function computeNextLapState(state: LapState, choice: LapChoice, facts: LapFacts): LapState {
    // // The stop after a split that changed nothing keeps the list, so the next call stops again.
    // const nextState: LapState = { ...state, lastSplitFiles: facts.splitFiles };
    const nextState: LapState = { ...state };
    if (choice.isLapStart) {
        nextState.lapCount = state.lapCount + 1;
        nextState.lastLapDebtLines = facts.debtLines;
    }
    if (choice.action === LapActionName.Split) {
        nextState.triedSplitFiles = [...state.triedSplitFiles, ...listUntriedSplitFiles(facts.splitFiles, state)];
        return nextState;
    }
    nextState.reportedSplitFiles = [...state.reportedSplitFiles, ...listUnreportedSkippedFiles(facts.splitFiles, state)];
    nextState.nextPhase = getPhaseAfter(choice.action);
    return nextState;
}
