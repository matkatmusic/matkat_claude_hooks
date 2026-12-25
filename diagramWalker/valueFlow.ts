// Finds the saved value names that every path from the Enter block has given when a block starts.
import { listPredecessorIds, listReachableIds } from "./diagramGraph.ts";
import { BlockClass, listNeedsNames, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";

// The key is a block id. The value is the names that have a value when that block starts.
export type KnownValues = Record<string, Set<string>>;

export function listBlockGains(block: RawBlock, returnedNames: string[]): string[] {
    if (block.classNames.includes(BlockClass.Enter))
        return listNeedsNames(block.notes.needs ?? "");
    if (block.classNames.includes(BlockClass.Command))
        return parseNameList(block.notes.saves ?? "");
    if (block.classNames.includes(BlockClass.AgentTask))
        return parseNameList(block.notes.saves ?? "");
    if (block.classNames.includes(BlockClass.Call))
        return ["lastCallEnd", "lastCallResult", ...returnedNames];
    if (block.classNames.includes(BlockClass.NoFitPath))
        return ["noFitReason"];
    return [];
}

function computeOutValues(block: RawBlock, inValues: Set<string>, returnedNames: string[]): Set<string> {
    const outValues = new Set<string>(inValues);
    for (const name of parseNameList(block.notes.forgets ?? ""))
        outValues.delete(name);
    for (const name of listBlockGains(block, returnedNames))
        outValues.add(name);
    return outValues;
}

function collectAllGains(diagram: RawDiagram, ids: string[], returnedByCallId: Record<string, string[]>): Set<string> {
    const allGains = new Set<string>();
    for (const id of ids) {
        for (const name of listBlockGains(diagram.blocks[id], returnedByCallId[id] ?? []))
            allGains.add(name);
    }
    return allGains;
}

function computeCommonValues(valueSets: Set<string>[]): Set<string> {
    const commonValues = new Set<string>(valueSets[0] ?? []);
    for (const valueSet of valueSets) {
        for (const name of [...commonValues]) {
            if (!valueSet.has(name))
                commonValues.delete(name);
        }
    }
    return commonValues;
}

function computeInValues(diagram: RawDiagram, previousIds: string[], knownValues: KnownValues, returnedByCallId: Record<string, string[]>): Set<string> {
    const previousOutValues: Set<string>[] = [];
    for (const previousId of previousIds)
        previousOutValues.push(computeOutValues(diagram.blocks[previousId], knownValues[previousId], returnedByCallId[previousId] ?? []));
    return computeCommonValues(previousOutValues);
}

function updateKnownValues(diagram: RawDiagram, id: string, previousIds: string[], knownValues: KnownValues, returnedByCallId: Record<string, string[]>): boolean {
    const newValues = computeInValues(diagram, previousIds, knownValues, returnedByCallId);
    const hasChanged = newValues.size !== knownValues[id].size;
    knownValues[id] = newValues;
    return hasChanged;
}

function listReachablePreviousIds(previousIds: string[], knownValues: KnownValues): string[] {
    const reachablePreviousIds: string[] = [];
    for (const previousId of previousIds) {
        if (knownValues[previousId] !== undefined)
            reachablePreviousIds.push(previousId);
    }
    return reachablePreviousIds;
}

function executeNarrowingPass(diagram: RawDiagram, enterId: string, knownValues: KnownValues, returnedByCallId: Record<string, string[]>): boolean {
    const predecessorIds = listPredecessorIds(diagram);
    let hasChanged = false;
    for (const id of Object.keys(knownValues)) {
        if (id === enterId)
            continue;
        const previousIds = listReachablePreviousIds(predecessorIds[id] ?? [], knownValues);
        const hasUpdated = updateKnownValues(diagram, id, previousIds, knownValues, returnedByCallId);
        if (hasUpdated)
            hasChanged = true;
    }
    return hasChanged;
}

export function computeKnownValues(diagram: RawDiagram, enterId: string, returnedByCallId: Record<string, string[]>): KnownValues {
    const reachableIds = [...listReachableIds(diagram, enterId)];
    const allGains = collectAllGains(diagram, reachableIds, returnedByCallId);
    const knownValues: KnownValues = {};
    for (const id of reachableIds)
        knownValues[id] = id === enterId ? new Set<string>() : new Set<string>(allGains);
    let hasChanged = true;
    while (hasChanged)
        hasChanged = executeNarrowingPass(diagram, enterId, knownValues, returnedByCallId);
    return knownValues;
}
