// test-helpers Debt lines and runs of the box choice with no change to the debt.
import { strict as assert } from "node:assert";
import { buildRunDebt, type RunDebt } from "./runDebt.ts";
import type { RunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { selectLapWork } from "./stuckItems.ts";

export function getLongLine(): string {
    return "/r/a.css: longer than the limit, 206 lines";
}

export function getVerbLine(): string {
    return "/r/b.ts: Function names need a verb";
}

export function getCommentLine(): string {
    return "/r/c.ts: long comment";
}

export function getLongFunctionLine(fileName: string, lineCount: number): string {
    return `/r/${fileName}: Function 'a' has too many lines (${lineCount}). Maximum allowed is 15.`;
}

export function createDebt(lines: Partial<RunDebt>): RunDebt {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    return { ...debt, ...lines };
}

// export function listBlocksUntilStop(debt: RunDebt, state: RunState): SketchBlock[] {
export function listBlocksUntilExit(debt: RunDebt, state: RunState): SketchBlock[] {
    const blocks: SketchBlock[] = [];
    // while (blocks.at(-1) !== SketchBlock.B_STOP_NO_DEBT_REMOVED) {
    let hasExited = false;
    while (!hasExited) {
        blocks.push(selectLapWork(debt, state, false).block);
        assert.ok(blocks.length < 20, blocks.join(" "));
        hasExited = blocks.at(-1) === SketchBlock.B_EXIT_DEBT_FIXING_LOOP;
    }
    return blocks;
}
