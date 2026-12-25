// test-helpers
import { parseDiagramLoosely } from "./parseDiagram.ts";
import { collectLoopFindings, type LoopFindings } from "./verifyLoopRules.ts";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";

export function createBlock(id: string, className: string = "Command", note?: string): TestBlock {
    return { id, className, label: id, note };
}

export function createCheckBlock(id: string, checkText: string): TestBlock {
    return createBlock(id, "Decision", `check: ${checkText}`);
}

export function createCommandBlocks(ids: string[]): TestBlock[] {
    const blocks: TestBlock[] = [];
    for (const id of ids)
        blocks.push(createBlock(id));
    return blocks;
}

export function findFindings(blocks: TestBlock[], edges: string[][]): LoopFindings {
    return collectLoopFindings(parseDiagramLoosely(buildDiagramText(blocks, edges)));
}

export function listProblemTexts(blocks: TestBlock[], edges: string[][]): string[] {
    const texts: string[] = [];
    for (const problem of findFindings(blocks, edges).problems)
        texts.push(problem.text);
    return texts;
}

export function formatProblem(fromId: string, toId: string, blockIds: string[]): string {
    return `${toId}: the arrow ${fromId} --> ${toId} closes a loop that has no loop check. Blocks of the loop: ${blockIds.join(", ")}`;
}

// Each link from index to index + 1 has two ways, so the ways around double with each link.
export function addSplitLink(ids: string[], edges: string[][], index: number): void {
    ids.push(`B_${index}`, `B_LEFT_${index}`, `B_RIGHT_${index}`);
    edges.push([`B_${index}`, `B_LEFT_${index}`], [`B_${index}`, `B_RIGHT_${index}`]);
    edges.push([`B_LEFT_${index}`, `B_${index + 1}`], [`B_RIGHT_${index}`, `B_${index + 1}`]);
}
