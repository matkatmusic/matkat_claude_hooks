// test-helpers
// Debt lines and runs of the box choice with no change to the debt.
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

export function createDebt(lines: Partial<RunDebt>): RunDebt {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    return { ...debt, ...lines };
}

export function listBlocksUntilStop(debt: RunDebt, state: RunState): SketchBlock[] {
    const blocks: SketchBlock[] = [];
    while (blocks.at(-1) !== SketchBlock.B_STOP_NO_DEBT_REMOVED) {
        blocks.push(selectLapWork(debt, state, false).block);
        assert.ok(blocks.length < 20, blocks.join(" "));
    }
    return blocks;
}
