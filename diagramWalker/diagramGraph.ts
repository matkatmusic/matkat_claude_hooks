// Walks the arrows of a diagram: reach, back reach, closing arrows and one way between two blocks.
import { BlockClass, isBlockOfClass, type RawDiagram } from "./parseDiagram.ts";

// followRouteOnly false follows every arrow of a disabled Decision, for the orphan rule.
function listKnownNextIds(diagram: RawDiagram, id: string, followRouteOnly: boolean = true): string[] {
    const knownNextIds: string[] = [];
    let nextIds = diagram.blocks[id]?.nextIds ?? [];
    const routeWhenDisabled = diagram.blocks[id]?.routeWhenDisabled;
    const isDisabledDecision = isBlockOfClass(diagram.blocks[id], BlockClass.Decision) && !diagram.blocks[id].enabled;
    const isRouteFollowed = isDisabledDecision && followRouteOnly;
    const isRouteUsable = isRouteFollowed && typeof routeWhenDisabled === "string";
    if (isRouteUsable)
        nextIds = [routeWhenDisabled];
    // for (const nextId of diagram.blocks[id]?.nextIds ?? []) {
    for (const nextId of nextIds) {
        if (diagram.blocks[nextId] !== undefined)
            knownNextIds.push(nextId);
    }
    return knownNextIds;
}

export function listReachableIds(diagram: RawDiagram, startId: string, followRouteOnly: boolean = true): Set<string> {
    const reachedIds = new Set<string>([startId]);
    const pendingIds = [startId];
    while (pendingIds.length > 0) {
        const id = pendingIds.pop() as string;
        for (const nextId of listKnownNextIds(diagram, id, followRouteOnly)) {
            if (reachedIds.has(nextId))
                continue;
            reachedIds.add(nextId);
            pendingIds.push(nextId);
        }
    }
    return reachedIds;
}

export function listPredecessorIds(diagram: RawDiagram): Record<string, string[]> {
    const predecessorIds: Record<string, string[]> = {};
    for (const id of Object.keys(diagram.blocks)) {
        for (const nextId of listKnownNextIds(diagram, id)) {
            predecessorIds[nextId] ??= [];
            predecessorIds[nextId].push(id);
        }
    }
    return predecessorIds;
}

export function listIdsThatReachAnId(diagram: RawDiagram, targetIds: string[]): Set<string> {
    const predecessorIds = listPredecessorIds(diagram);
    const reachingIds = new Set<string>(targetIds);
    const pendingIds = [...targetIds];
    while (pendingIds.length > 0) {
        const id = pendingIds.pop() as string;
        for (const previousId of predecessorIds[id] ?? []) {
            if (reachingIds.has(previousId))
                continue;
            reachingIds.add(previousId);
            pendingIds.push(previousId);
        }
    }
    return reachingIds;
}

export interface Arrow {
    fromId: string;
    toId: string;
}

function collectClosingArrows(diagram: RawDiagram, id: string, visitedIds: Set<string>, pathIds: Set<string>, arrows: Arrow[]): void {
    visitedIds.add(id);
    pathIds.add(id);
    for (const nextId of [...new Set(listKnownNextIds(diagram, id))].sort()) {
        if (pathIds.has(nextId))
            arrows.push({ fromId: id, toId: nextId });
        else if (!visitedIds.has(nextId))
            collectClosingArrows(diagram, nextId, visitedIds, pathIds, arrows);
    }
    pathIds.delete(id);
}

function compareArrows(first: Arrow, second: Arrow): number {
    return `${first.toId} ${first.fromId}`.localeCompare(`${second.toId} ${second.fromId}`);
}

// The arrows that point back at the current path, sorted by target. The walk starts at the start ids, then at each block not yet seen.
export function listClosingArrows(diagram: RawDiagram, startIds: string[]): Arrow[] {
    const visitedIds = new Set<string>();
    const arrows: Arrow[] = [];
    for (const id of [...startIds, ...Object.keys(diagram.blocks).sort()]) {
        if (!visitedIds.has(id))
            collectClosingArrows(diagram, id, visitedIds, new Set<string>(), arrows);
    }
    arrows.sort(compareArrows);
    return arrows;
}

// The start and each block reached from it. The walk does not go on past the stop block.
function collectIdsUpTo(nextIdsById: Record<string, string[]>, startId: string, stopId: string): Set<string> {
    const reachedIds = new Set<string>([startId]);
    const pendingIds = [startId];
    for (const id of pendingIds) {
        if (id === stopId)
            continue;
        for (const nextId of nextIdsById[id] ?? []) {
            if (!reachedIds.has(nextId)) {
                reachedIds.add(nextId);
                pendingIds.push(nextId);
            }
        }
    }
    return reachedIds;
}

// Each block on a way from the arrow target back to the arrow source. The target is first.
export function listLoopIds(diagram: RawDiagram, arrow: Arrow): string[] {
    const knownNextIds: Record<string, string[]> = {};
    for (const id of Object.keys(diagram.blocks))
        knownNextIds[id] = listKnownNextIds(diagram, id);
    const idsFromTheTarget = collectIdsUpTo(knownNextIds, arrow.toId, arrow.fromId);
    const idsToTheSource = collectIdsUpTo(listPredecessorIds(diagram), arrow.fromId, arrow.toId);
    const loopIds = [arrow.toId];
    for (const id of [...idsFromTheTarget].sort()) {
        if (id !== arrow.toId && idsToTheSource.has(id))
            loopIds.push(id);
    }
    return loopIds;
}

// For each block reached from the start without a removed block: the block before it.
function collectPreviousIds(diagram: RawDiagram, startId: string, removedIds: Set<string>): Map<string, string | undefined> {
    const previousIds = new Map<string, string | undefined>([[startId, undefined]]);
    const pendingIds = [startId];
    for (const id of pendingIds) {
        for (const nextId of listKnownNextIds(diagram, id)) {
            const isNewStep = !previousIds.has(nextId) && !removedIds.has(nextId);
            if (isNewStep) {
                previousIds.set(nextId, id);
                pendingIds.push(nextId);
            }
        }
    }
    return previousIds;
}

// The blocks of one shortest way from the start to the end that uses no removed block.
export function findWayIds(diagram: RawDiagram, startId: string, endId: string, removedIds: Set<string>): string[] | undefined {
    if (removedIds.has(startId))
        return undefined;
    const previousIds = collectPreviousIds(diagram, startId, removedIds);
    if (!previousIds.has(endId))
        return undefined;
    const wayIds: string[] = [];
    for (let id: string | undefined = endId; id !== undefined; id = previousIds.get(id))
        wayIds.push(id);
    return wayIds;
}

/* Off: the count of simple loops explodes, and the loop rule now reports one problem per closing arrow.
// The later blocks that have a way back to the start block through later blocks.
function listReturningIds(predecessorIds: Record<string, string[]>, orderOfId: Record<string, number>, startId: string): Set<string> {
    const returningIds = new Set<string>();
    const pendingIds = [startId];
    while (pendingIds.length > 0) {
        const id = pendingIds.pop() as string;
        for (const previousId of predecessorIds[id] ?? []) {
            const isLaterBlock = orderOfId[previousId] > orderOfId[startId];
            if (isLaterBlock && !returningIds.has(previousId)) {
                returningIds.add(previousId);
                pendingIds.push(previousId);
            }
        }
    }
    return returningIds;
}

function collectLoopsFrom(diagram: RawDiagram, returningIds: Set<string>, pathIds: string[], loops: string[][]): void {
    const startId = pathIds[0];
    for (const nextId of listKnownNextIds(diagram, pathIds[pathIds.length - 1])) {
        if (nextId === startId)
            loops.push([...pathIds]);
        if (returningIds.has(nextId) && !pathIds.includes(nextId)) {
            pathIds.push(nextId);
            collectLoopsFrom(diagram, returningIds, pathIds, loops);
            pathIds.pop();
        }
    }
}

// ponytail: the time grows with the count of simple loops, which can explode; report one loop per group if it does.
export function listSimpleLoops(diagram: RawDiagram): string[][] {
    const orderOfId: Record<string, number> = {};
    const ids = Object.keys(diagram.blocks);
    for (const [index, id] of ids.entries())
        orderOfId[id] = index;
    const loops: string[][] = [];
    const predecessorIds = listPredecessorIds(diagram);
    for (const id of ids)
        collectLoopsFrom(diagram, listReturningIds(predecessorIds, orderOfId, id), [id], loops);
    return loops;
}
*/
