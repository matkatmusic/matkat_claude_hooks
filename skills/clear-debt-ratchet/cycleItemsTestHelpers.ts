// test-helpers: a fake project where a box removes its lines and a cycle line comes back.
import { strict as assert } from "node:assert";
import { removeLines } from "./cycleItems.ts";
import { DebtKind } from "./debtKinds.ts";
import type { RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { selectLapWork, type LapWork } from "./stuckItems.ts";

export interface FakeLine {
    kind: DebtKind;
    line: string;
}

export function getFileLine(lineCount: number): FakeLine {
    return { kind: DebtKind.LongFile, line: `/r/a.ts: longer than the limit, ${lineCount} lines` };
}

export function getNameLine(): FakeLine {
    return { kind: DebtKind.FunctionName, line: "/r/a.ts: Function names need a verb" };
}

export function getGlobalLine(): FakeLine {
    return { kind: DebtKind.GlobalVariable, line: "/r/a.ts: No global variables" };
}

// Each cycle line comes back as the next one, the last one as the first one.
export function createRepairs(cycle: FakeLine[]): Map<string, FakeLine> {
    const repairs = new Map<string, FakeLine>();
    for (let index = 0; index < cycle.length; index++)
        repairs.set(cycle[index].line, cycle[(index + 1) % cycle.length]);
    return repairs;
}

function getFirstKind(debt: RunDebt): DebtKind {
    for (const kind of Object.values(DebtKind)) {
        const hasDebtOfKind = debt[kind].length > 0;
        if (hasDebtOfKind)
            return kind;
    }
    throw new Error("A box has no debt");
}

// The box works on the first kind of its debt.
function executeFakeBox(debt: RunDebt, workDebt: RunDebt, repairs: Map<string, FakeLine>): void {
    const kind = getFirstKind(workDebt);
    for (const line of [...workDebt[kind]]) {
        debt[kind] = removeLines(debt[kind], [line]);
        const next = repairs.get(line);
        if (next)
            debt[next.kind].push(next.line);
    }
}

// export function executeFakeProject(debt: RunDebt, state: RunState, repairs: Map<string, FakeLine>): { blocks: SketchBlock[]; lap: LapWork } {
export function executeFakeProject(debt: RunDebt, state: RunState, repairs: Map<string, FakeLine>, lapLimit = 20): { blocks: SketchBlock[]; lap: LapWork } {
    const blocks: SketchBlock[] = [];
    while (true) {
        const lap = selectLapWork(debt, state, false);
        blocks.push(lap.block);
        assert.ok(blocks.length < lapLimit, blocks.join(" "));
        // const isEnd = lap.block === SketchBlock.B_STOP_NO_DEBT_REMOVED || lap.block === SketchBlock.B_EXIT_DEBT_FIXING_LOOP;
        const isEnd = lap.block === SketchBlock.B_EXIT_DEBT_FIXING_LOOP;
        if (isEnd)
            return { blocks, lap };
        executeFakeBox(debt, lap.debt, repairs);
    }
}
