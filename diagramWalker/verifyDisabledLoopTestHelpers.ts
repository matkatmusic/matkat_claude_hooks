// test-helpers
import { parseDiagramLoosely, type RawDiagram } from "./parseDiagram.ts";
import { createLoopBlocks, createLoopEdges, disablePassingDecision } from "./verifyDisabledTestHelpers.ts";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";

export function parseLoopDiagramWithRoute(route: string | undefined): RawDiagram {
    const blocks = createLoopBlocks();
    if (route !== undefined)
        disablePassingDecision(blocks, "Q_CHECK", route);
    return parseDiagramLoosely(buildDiagramText(blocks, createLoopEdges()));
}

export function disableEmptyDecisionToNo(blocks: TestBlock[]): void {
    disablePassingDecision(blocks, "Q_EMPTY", "Q_EMPTY_N");
}

export function disableLimitDecisionToNo(blocks: TestBlock[]): void {
    disablePassingDecision(blocks, "Q_LIMIT", "Q_LIMIT_N");
}
