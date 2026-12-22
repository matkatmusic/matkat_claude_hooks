// Grammar rules of the whole graph: Enter and exit blocks, orphans and dead ends.
import { listIdsThatReachAnId, listReachableIds } from "./diagramGraph.ts";
import { BlockClass, isBlockOfClass, type RawDiagram } from "./parseDiagram.ts";

export function listBlockIdsOfClass(diagram: RawDiagram, className: BlockClass): string[] {
    const ids: string[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (isBlockOfClass(block, className))
            ids.push(block.id);
    }
    return ids;
}

export function findSingleEnterId(diagram: RawDiagram): string | undefined {
    const enterIds = listBlockIdsOfClass(diagram, BlockClass.Enter);
    return enterIds.length === 1 ? enterIds[0] : undefined;
}

function collectEnterProblems(diagram: RawDiagram): string[] {
    const enterIds = listBlockIdsOfClass(diagram, BlockClass.Enter);
    const problems: string[] = [];
    if (enterIds.length === 0)
        problems.push("diagram: the diagram has no Enter block");
    if (enterIds.length > 1)
        problems.push(`diagram: the diagram has ${enterIds.length} Enter blocks: ${enterIds.join(", ")}`);
    for (const enterId of enterIds) {
        for (const block of Object.values(diagram.blocks)) {
            if (block.nextIds.includes(enterId))
                problems.push(`${enterId}: an arrow goes into the Enter block, from ${block.id}`);
        }
    }
    return problems;
}

function collectOrphanProblems(diagram: RawDiagram): string[] {
    const enterId = findSingleEnterId(diagram);
    if (enterId === undefined)
        return [];
    const problems: string[] = [];
    // const reachableIds = listReachableIds(diagram, enterId);
    const reachableIds = listReachableIds(diagram, enterId, false);
    for (const id of Object.keys(diagram.blocks)) {
        if (!reachableIds.has(id))
            problems.push(`${id}: the Enter block cannot reach this block`);
    }
    return problems;
}

function collectDeadEndProblems(diagram: RawDiagram): string[] {
    const exitIds = [...listBlockIdsOfClass(diagram, BlockClass.ExitComplete), ...listBlockIdsOfClass(diagram, BlockClass.ExitStopped)];
    const idsThatReachAnExit = listIdsThatReachAnId(diagram, exitIds);
    const problems: string[] = [];
    for (const id of Object.keys(diagram.blocks)) {
        if (!idsThatReachAnExit.has(id))
            problems.push(`${id}: no route leads from this block to an exit block`);
    }
    return problems;
}

export function collectGraphProblems(diagram: RawDiagram): string[] {
    const problems = collectEnterProblems(diagram);
    const exitCompleteIds = listBlockIdsOfClass(diagram, BlockClass.ExitComplete);
    if (exitCompleteIds.length === 0)
        problems.push("diagram: the diagram has no Exit-complete block");
    problems.push(...collectOrphanProblems(diagram), ...collectDeadEndProblems(diagram));
    return problems;
}
