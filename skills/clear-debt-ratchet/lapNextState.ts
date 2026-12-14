/* Out of use: S_TURN_OFF_OLD. runState.ts replaces the lap state.
// The lap state to store after an action.
import { LapActionName, LapPhase, listUnreportedSkippedFiles, listUntriedSplitFiles, type LapChoice, type LapFacts } from "./lapAction.ts";
import { listPhaseLines, type DebtPhase } from "./debtPhases.ts";
import type { LapState } from "./lapState.ts";

function getPhaseAfter(action: LapActionName): LapPhase {
    // A rename is a phase of its own now: the next call picks the first phase with debt again.
    // if (action === LapActionName.Rename)
    //     return LapPhase.Values;
    if (action === LapActionName.Values)
        return LapPhase.Fix;
    // Fix ends the lap. Done, stop and limit end the loop.
    return LapPhase.Rename;
}

function addPhaseLap(phaseLapCounts: LapState["phaseLapCounts"], phase: DebtPhase): LapState["phaseLapCounts"] {
    return { ...phaseLapCounts, [phase]: (phaseLapCounts[phase] ?? 0) + 1 };
}

export function computeNextLapState(state: LapState, choice: LapChoice, facts: LapFacts): LapState {
    // // The stop after a split that changed nothing keeps the list, so the next call stops again.
    // const nextState: LapState = { ...state, lastSplitFiles: facts.splitFiles };
    const nextState: LapState = { ...state };
    if (choice.isLapStart) {
        nextState.lapCount = state.lapCount + 1;
        // A lap start always has its phase.
        nextState.phaseLapCounts = addPhaseLap(state.phaseLapCounts, choice.phase!);
        nextState.lastLapDebtLines = listPhaseLines(choice.phase, facts);
    }
    if (choice.action === LapActionName.Split) {
        nextState.triedSplitFiles = [...state.triedSplitFiles, ...listUntriedSplitFiles(facts.splitFiles, state)];
        return nextState;
    }
    nextState.reportedSplitFiles = [...state.reportedSplitFiles, ...listUnreportedSkippedFiles(facts.splitFiles, state)];
    nextState.nextPhase = getPhaseAfter(choice.action);
    return nextState;
}
*/
