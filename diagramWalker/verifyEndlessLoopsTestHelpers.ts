// test-helpers
import type { VerifyResult } from "./verifyDiagramGrammar.ts";
import { createLoopBlocks, createLoopEdges } from "./verifyDisabledTestHelpers.ts";
import { createMiniLoopBlocks, createMiniLoopEdges, findTestBlock, removeTestEdge, validateTestBlocks } from "./verifyTestHelpers.ts";
import type { TestBlock } from "./walkDiagramTestHelpers.ts";

export function listMiniLoopIds(): string[] {
    return ["B_STEP", "Q_LOOP", "Q_LOOP_N"];
}

export function createEndlessLoop(kind: string, blockIds: string[]) {
    return { firstBlockId: blockIds[0], blockIds, kind };
}

export function validateMiniLoop(checkText: string, edges: string[][] = createMiniLoopEdges()): VerifyResult {
    return validateTestBlocks(createMiniLoopBlocks(checkText), edges);
}

// The only arrow out of the loop is gone.
export function createClosedMiniLoopEdges(): string[][] {
    return removeTestEdge(createMiniLoopEdges(), "Q_LOOP", "Q_LOOP_Y");
}

export function createCommandBlocks(ids: string[]): TestBlock[] {
    const blocks: TestBlock[] = [];
    for (const id of ids)
        blocks.push({ id, className: "Command", label: id });
    return blocks;
}

export function containsLineStart(lines: string[], lineStart: string): boolean {
    for (const line of lines) {
        if (line.startsWith(lineStart))
            return true;
    }
    return false;
}

export function validateLoopWithBadEnabledValue(): void {
    const blocks = createLoopBlocks();
    findTestBlock(blocks, "Q_CHECK").enabled = "no";
    validateTestBlocks(blocks, createLoopEdges());
}
