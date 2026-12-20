// Walks the arrows of a diagram: reach, back reach and simple loops.
import type { RawDiagram } from "./parseDiagram.ts";

function listKnownNextIds(diagram: RawDiagram, id: string): string[] {
    const knownNextIds: string[] = [];
    for (const nextId of diagram.blocks[id]?.nextIds ?? []) {
        if (diagram.blocks[nextId] !== undefined)
            knownNextIds.push(nextId);
    }
    return knownNextIds;
}

export function listReachableIds(diagram: RawDiagram, startId: string): Set<string> {
    const reachedIds = new Set<string>([startId]);
    const pendingIds = [startId];
    while (pendingIds.length > 0) {
        const id = pendingIds.pop() as string;
        for (const nextId of listKnownNextIds(diagram, id)) {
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

function collectLoopsFrom(diagram: RawDiagram, orderOfId: Record<string, number>, pathIds: string[], loops: string[][]): void {
    const startId = pathIds[0];
    for (const nextId of listKnownNextIds(diagram, pathIds[pathIds.length - 1])) {
        if (nextId === startId)
            loops.push([...pathIds]);
        const isLaterBlock = orderOfId[nextId] > orderOfId[startId];
        if (isLaterBlock && !pathIds.includes(nextId)) {
            pathIds.push(nextId);
            collectLoopsFrom(diagram, orderOfId, pathIds, loops);
            pathIds.pop();
        }
    }
}

// ponytail: the list of simple loops grows fast on a very big diagram.
export function listSimpleLoops(diagram: RawDiagram): string[][] {
    const orderOfId: Record<string, number> = {};
    const ids = Object.keys(diagram.blocks);
    for (const [index, id] of ids.entries())
        orderOfId[id] = index;
    const loops: string[][] = [];
    for (const id of ids)
        collectLoopsFrom(diagram, orderOfId, [id], loops);
    return loops;
}
