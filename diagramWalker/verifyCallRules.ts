// Grammar rules of Call blocks: needs and passes names, values of passes names, the last call decision.
import { BlockClass, isBlockOfClass, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { CheckKind, getLastCallCheckText, readBlockCheck } from "./parseCheckText.ts";
import type { KnownValues } from "./valueFlow.ts";

export interface CalleeInfo {
    needNames: string[];
    returnNames: string[];
}

function collectLastCallDecisionProblems(diagram: RawDiagram, callBlock: RawBlock): string[] {
    const nextBlock = diagram.blocks[callBlock.nextIds[0]];
    const problem = `${callBlock.id}: the block after a Call block must be a decision with the check ${getLastCallCheckText()}`;
    const isDecision = isBlockOfClass(nextBlock, BlockClass.Decision);
    if (!isDecision)
        return [problem];
    const hasLastCallCheck = readBlockCheck(nextBlock)?.kind === CheckKind.LastCallComplete;
    return hasLastCallCheck ? [] : [problem];
}

function collectPassesProblems(callBlock: RawBlock, calleeInfo: CalleeInfo, knownNames: Set<string> | undefined): string[] {
    const problems: string[] = [];
    const passNames = parseNameList(callBlock.notes.passes ?? "");
    for (const name of calleeInfo.needNames) {
        if (!passNames.includes(name))
            problems.push(`${callBlock.id}: the called diagram needs ${name}, and the passes: line does not give it`);
    }
    for (const name of passNames) {
        if (!calleeInfo.needNames.includes(name))
            problems.push(`${callBlock.id}: the passes: name ${name} is not in the needs: line of the called diagram`);
        if (knownNames !== undefined && !knownNames.has(name))
            problems.push(`${callBlock.id}: the passes: name ${name} has no value on every path that leads to this Call block`);
    }
    return problems;
}

export function collectCallProblems(diagram: RawDiagram, knownValues: KnownValues, calleeInfoByCallId: Record<string, CalleeInfo>): string[] {
    const problems: string[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (!isBlockOfClass(block, BlockClass.Call))
            continue;
        problems.push(...collectLastCallDecisionProblems(diagram, block));
        const calleeInfo = calleeInfoByCallId[block.id];
        if (calleeInfo !== undefined)
            problems.push(...collectPassesProblems(block, calleeInfo, knownValues[block.id]));
    }
    return problems;
}
