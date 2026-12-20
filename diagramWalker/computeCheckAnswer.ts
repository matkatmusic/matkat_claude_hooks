// Answers a check: decision. True means Yes.
import { BlockClass, type Diagram } from "./parseDiagram.ts";
import { CheckKind, parseCheckText } from "./parseCheckText.ts";
import type { WalkState } from "./walkState.ts";

function getSavedLines(state: WalkState, name: string): string[] {
    const lines = state.savedValues[name];
    if (lines === undefined)
        throw new Error(`There is no saved value named ${name}`);
    return lines;
}

function computeSeenBeforeAnswer(name: string, decisionId: string, state: WalkState): boolean {
    const sortedLines = [...getSavedLines(state, name)].sort();
    const seenLists = state.seenLists[decisionId] ?? [];
    let isSeen = false;
    for (const seenList of seenLists) {
        const isSameList = JSON.stringify(seenList) === JSON.stringify(sortedLines);
        if (isSameList)
            isSeen = true;
    }
    state.seenLists[decisionId] = [...seenLists, sortedLines];
    return isSeen;
}

// function computeVisitsReachAnswer(visitLimit: number, decisionId: string, state: WalkState): boolean {
//     if (visitLimit < 1)
//         throw new Error(`The visit limit must be 1 or more: ${visitLimit}`);
//     const visitCount = (state.visitCounts[decisionId] ?? 0) + 1;
//     state.visitCounts[decisionId] = visitCount;
//     return visitCount >= visitLimit;
// }

function computeVisitsToReachAnswer(decisionName: string, visitLimitText: string, state: WalkState, diagram: Diagram): boolean {
    const decision = diagram.blocks[decisionName];
    if (decision === undefined)
        throw new Error(`The diagram has no decision named ${decisionName}`);
    if (decision.className !== BlockClass.Decision)
        throw new Error(`The diagram has no decision named ${decisionName}`);
    const visitLimit = Number(visitLimitText);
    if (!Number.isInteger(visitLimit) || visitLimit < 1)
        throw new Error(`The visit limit must be a whole number of 1 or more: ${visitLimitText}`);
    return (state.visitCounts[decisionName] ?? 0) >= visitLimit;
}

// export function computeCheckAnswer(checkText: string, decisionId: string, state: WalkState, diagram: Diagram): boolean {
//     const emptyMatch = checkText.match(/^(\w+) is empty$/);
//     if (emptyMatch !== null)
//         return getSavedLines(state, emptyMatch[1]).length === 0;
//     const seenMatch = checkText.match(/^(\w+) was seen before$/);
//     if (seenMatch !== null)
//         return computeSeenBeforeAnswer(seenMatch[1], decisionId, state);
//     const visitsToMatch = checkText.match(/^visits to (\w+) reach (\S+)$/);
//     if (visitsToMatch !== null)
//         return computeVisitsToReachAnswer(visitsToMatch[1], visitsToMatch[2], state, diagram);
//     throw new Error(`This is an unknown check, the walker cannot answer it: ${checkText}`);
// }

export function computeCheckAnswer(checkText: string, decisionId: string, state: WalkState, diagram: Diagram): boolean {
    const check = parseCheckText(checkText);
    if (check === undefined)
        throw new Error(`This is an unknown check, the walker cannot answer it: ${checkText}`);
    if (check.kind === CheckKind.IsEmpty)
        return getSavedLines(state, check.savedValueName as string).length === 0;
    if (check.kind === CheckKind.SeenBefore)
        return computeSeenBeforeAnswer(check.savedValueName as string, decisionId, state);
    if (check.kind === CheckKind.VisitsTo)
        return computeVisitsToReachAnswer(check.decisionName as string, check.visitLimitText as string, state, diagram);
    return getSavedLines(state, "lastCallEnd")[0] === "complete";
}
