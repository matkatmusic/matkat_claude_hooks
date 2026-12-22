// Grammar rules of a block with "enabled":false: the class must allow it, and only a disabled Decision has routeWhenDisabled.
import { BlockClass, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";
import { readBlockClass } from "./verifyBlockRules.ts";

function listClassesThatCanBeDisabled(): BlockClass[] {
    return [BlockClass.Command, BlockClass.AgentTask, BlockClass.Call, BlockClass.Decision];
}

// function collectDisabledClassProblems(block: RawBlock, blockClass: BlockClass | undefined): string[] {
//     if (block.enabled || blockClass === undefined)
//         return [];
//     if (listClassesThatCanBeDisabled().includes(blockClass))
//         return [];
//     return [`${block.id}: the class ${blockClass} cannot be disabled`];
// }
function collectDisabledClassProblems(block: RawBlock, blockClass: BlockClass | undefined): PlacedLine[] {
    if (block.enabled || blockClass === undefined)
        return [];
    if (listClassesThatCanBeDisabled().includes(blockClass))
        return [];
    return [{ text: `${block.id}: the class ${blockClass} cannot be disabled`, place: { blockId: block.id, part: PlacePart.PropsKey, name: "enabled" } }];
}

// function collectRouteWhenDisabledProblems(diagram: RawDiagram, block: RawBlock, blockClass: BlockClass | undefined): string[] {
//     const route = block.routeWhenDisabled;
//     const isDisabledDecision = blockClass === BlockClass.Decision && !block.enabled;
//     if (!isDisabledDecision) {
//         if (route === undefined)
//             return [];
//         return [`${block.id}: routeWhenDisabled is allowed only on a Decision with "enabled":false`];
//     }
//     if (route === undefined)
//         return [`${block.id}: a Decision with "enabled":false needs a routeWhenDisabled`];
//     if (typeof route !== "string")
//         return [`${block.id}: the routeWhenDisabled must be a text`];
//     const isImmediateNextBlock = block.nextIds.includes(route) && diagram.blocks[route] !== undefined;
//     if (!isImmediateNextBlock)
//         return [`${block.id}: the routeWhenDisabled ${route} is not an immediate next block of this Decision`];
//     return [];
// }
function collectRouteWhenDisabledProblems(diagram: RawDiagram, block: RawBlock, blockClass: BlockClass | undefined): PlacedLine[] {
    const route = block.routeWhenDisabled;
    const isDisabledDecision = blockClass === BlockClass.Decision && !block.enabled;
    if (!isDisabledDecision) {
        if (route === undefined)
            return [];
        return [{ text: `${block.id}: routeWhenDisabled is allowed only on a Decision with "enabled":false`, place: { blockId: block.id, part: PlacePart.PropsKey, name: "routeWhenDisabled" } }];
    }
    if (route === undefined)
        return [{ text: `${block.id}: a Decision with "enabled":false needs a routeWhenDisabled`, place: { blockId: block.id, part: PlacePart.PropsKey, name: "enabled" } }];
    if (typeof route !== "string")
        return [{ text: `${block.id}: the routeWhenDisabled must be a text`, place: { blockId: block.id, part: PlacePart.PropsKey, name: "routeWhenDisabled" } }];
    const isImmediateNextBlock = block.nextIds.includes(route) && diagram.blocks[route] !== undefined;
    if (!isImmediateNextBlock)
        return [{ text: `${block.id}: the routeWhenDisabled ${route} is not an immediate next block of this Decision`, place: { blockId: block.id, part: PlacePart.PropsKey, name: "routeWhenDisabled" } }];
    return [];
}

// export function collectDisabledProblems(diagram: RawDiagram): string[] {
//     const problems: string[] = [];
//     for (const block of Object.values(diagram.blocks)) {
//         const blockClass = readBlockClass(block);
//         problems.push(...collectDisabledClassProblems(block, blockClass), ...collectRouteWhenDisabledProblems(diagram, block, blockClass));
//     }
//     return problems;
// }
export function collectDisabledProblems(diagram: RawDiagram): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        const blockClass = readBlockClass(block);
        problems.push(...collectDisabledClassProblems(block, blockClass), ...collectRouteWhenDisabledProblems(diagram, block, blockClass));
    }
    return problems;
}
