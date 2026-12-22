// Grammar rules of the whole graph: Enter and exit blocks, orphans and dead ends.
import { listIdsThatReachAnId, listReachableIds } from "./diagramGraph.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";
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

// function collectEnterProblems(diagram: RawDiagram): string[] {
function collectEnterProblems(diagram: RawDiagram): PlacedLine[] {
    const enterIds = listBlockIdsOfClass(diagram, BlockClass.Enter);
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    if (enterIds.length === 0)
        // problems.push("diagram: the diagram has no Enter block");
        problems.push({ text: "diagram: the diagram has no Enter block", place: null });
    if (enterIds.length > 1)
        // problems.push(`diagram: the diagram has ${enterIds.length} Enter blocks: ${enterIds.join(", ")}`);
        problems.push({ text: `diagram: the diagram has ${enterIds.length} Enter blocks: ${enterIds.join(", ")}`, place: null });
    for (const enterId of enterIds) {
        for (const block of Object.values(diagram.blocks)) {
            if (block.nextIds.includes(enterId))
                // problems.push(`${enterId}: an arrow goes into the Enter block, from ${block.id}`);
                problems.push({ text: `${enterId}: an arrow goes into the Enter block, from ${block.id}`, place: { blockId: block.id, part: PlacePart.Arrow, name: enterId } });
        }
    }
    return problems;
}

// function collectOrphanProblems(diagram: RawDiagram): string[] {
function collectOrphanProblems(diagram: RawDiagram): PlacedLine[] {
    const enterId = findSingleEnterId(diagram);
    if (enterId === undefined)
        return [];
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    // const reachableIds = listReachableIds(diagram, enterId);
    const reachableIds = listReachableIds(diagram, enterId, false);
    for (const id of Object.keys(diagram.blocks)) {
        if (!reachableIds.has(id))
            // problems.push(`${id}: the Enter block cannot reach this block`);
            problems.push({ text: `${id}: the Enter block cannot reach this block`, place: { blockId: id, part: PlacePart.Declaration, name: null } });
    }
    return problems;
}

// function collectDeadEndProblems(diagram: RawDiagram): string[] {
function collectDeadEndProblems(diagram: RawDiagram): PlacedLine[] {
    const exitIds = [...listBlockIdsOfClass(diagram, BlockClass.ExitComplete), ...listBlockIdsOfClass(diagram, BlockClass.ExitStopped)];
    const idsThatReachAnExit = listIdsThatReachAnId(diagram, exitIds);
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    for (const id of Object.keys(diagram.blocks)) {
        if (!idsThatReachAnExit.has(id))
            // problems.push(`${id}: no route leads from this block to an exit block`);
            problems.push({ text: `${id}: no route leads from this block to an exit block`, place: { blockId: id, part: PlacePart.Declaration, name: null } });
    }
    return problems;
}

// export function collectGraphProblems(diagram: RawDiagram): string[] {
export function collectGraphProblems(diagram: RawDiagram): PlacedLine[] {
    const problems = collectEnterProblems(diagram);
    const exitCompleteIds = listBlockIdsOfClass(diagram, BlockClass.ExitComplete);
    if (exitCompleteIds.length === 0)
        // problems.push("diagram: the diagram has no Exit-complete block");
        problems.push({ text: "diagram: the diagram has no Exit-complete block", place: null });
    problems.push(...collectOrphanProblems(diagram), ...collectDeadEndProblems(diagram));
    return problems;
}
