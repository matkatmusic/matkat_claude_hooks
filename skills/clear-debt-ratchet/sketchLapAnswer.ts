// The answer of one lap: the next box of the sketch, its fields and the stuck items.
import { DebtKind } from "./debtKinds.ts";
import { filterLapItems } from "./filterLapItems.ts";
import { listBoxLaunchers, listBoxLoadableFiles, type BoxFields, type SketchLap } from "./launchSketchBox.ts";
import { listPythonPaths } from "./pythonChecks.ts";
import { listProjectRunnerLines } from "./pythonRunners.ts";
import type { RunDebt } from "./runDebt.ts";
import { writeRunState, type RunState } from "./runState.ts";
import type { SketchBlock } from "./sketchBlock.ts";
import { listStuckItems, selectLapWork } from "./stuckItems.ts";

export interface LapAnswer extends BoxFields {
    block: SketchBlock;
    debtCounts: Record<string, number>;
    stuckItems?: string[];
    reason?: string;
}

function countDebt(debt: RunDebt): Record<string, number> {
    const debtCounts: Record<string, number> = {};
    for (const kind of Object.values(DebtKind))
        debtCounts[kind] = debt[kind].length;
    return debtCounts;
}

// The helpers that edit a .py file get these lines.
function listRunnerFields(repoRoot: string): BoxFields {
    const pythonPaths = listPythonPaths(repoRoot);
    const hasPythonFiles = pythonPaths.length > 0;
    if (!hasPythonFiles)
        return {};
    return { pythonRunnerLines: listProjectRunnerLines(repoRoot, pythonPaths) };
}

function addFixLap(state: RunState, lap: SketchLap): void {
    // state.hasFoundDebt = true;
    state.lapCount += 1;
    state.loadableFiles = [...new Set([...state.loadableFiles, ...listBoxLoadableFiles(lap)])];
}

// The state changes after the launch: a launch that fails must not count as a lap.
function addBoxFields(answer: LapAnswer, lap: SketchLap, state: RunState, workDebt: RunDebt): void {
    const launchBox = listBoxLaunchers()[answer.block];
    if (launchBox === undefined)
        return;
    const boxLap = filterLapItems(lap, workDebt);
    // Object.assign(answer, launchBox(boxLap), listRunnerFields(boxLap.settings.repoRoot));
    const { handedLines, ...boxFields } = launchBox(boxLap);
    Object.assign(answer, boxFields, listRunnerFields(boxLap.settings.repoRoot));
    // Only the lines that the box hands out can be stuck after it.
    if (handedLines !== undefined)
        state.lastBox!.lines = handedLines;
    addFixLap(state, boxLap);
}

export function buildLapAnswer(lap: SketchLap, state: RunState, callNumber: number, isNameScan: boolean): LapAnswer {
    const { debt } = lap.scan;
    const work = selectLapWork(debt, state, isNameScan);
    const answer: LapAnswer = { block: work.block, debtCounts: countDebt(debt), reason: work.reason };
    const stuckItems = listStuckItems(debt, state.stuckLines);
    if (stuckItems.length > 0)
        answer.stuckItems = stuckItems;
    addBoxFields(answer, lap, state, work.debt);
    // One write holds the state and the answer, so they cannot differ.
    state.lastLap = { callNumber, answer };
    writeRunState(lap.settings.repoRoot, state);
    return answer;
}
