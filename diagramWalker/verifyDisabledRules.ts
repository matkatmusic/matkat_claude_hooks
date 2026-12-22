// Grammar rules of a block with "enabled":false: the class must allow it, and only a disabled Decision has routeWhenDisabled.
import { BlockClass, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { readBlockClass } from "./verifyBlockRules.ts";

function listClassesThatCanBeDisabled(): BlockClass[] {
    return [BlockClass.Command, BlockClass.AgentTask, BlockClass.Call, BlockClass.Decision];
}

function collectDisabledClassProblems(block: RawBlock, blockClass: BlockClass | undefined): string[] {
    if (block.enabled || blockClass === undefined)
        return [];
    if (listClassesThatCanBeDisabled().includes(blockClass))
        return [];
    return [`${block.id}: the class ${blockClass} cannot be disabled`];
}

function collectRouteWhenDisabledProblems(diagram: RawDiagram, block: RawBlock, blockClass: BlockClass | undefined): string[] {
    const route = block.routeWhenDisabled;
    const isDisabledDecision = blockClass === BlockClass.Decision && !block.enabled;
    if (!isDisabledDecision) {
        if (route === undefined)
            return [];
        return [`${block.id}: routeWhenDisabled is allowed only on a Decision with "enabled":false`];
    }
    if (route === undefined)
        return [`${block.id}: a Decision with "enabled":false needs a routeWhenDisabled`];
    if (typeof route !== "string")
        return [`${block.id}: the routeWhenDisabled must be a text`];
    const isImmediateNextBlock = block.nextIds.includes(route) && diagram.blocks[route] !== undefined;
    if (!isImmediateNextBlock)
        return [`${block.id}: the routeWhenDisabled ${route} is not an immediate next block of this Decision`];
    return [];
}

export function collectDisabledProblems(diagram: RawDiagram): string[] {
    const problems: string[] = [];
    for (const block of Object.values(diagram.blocks)) {
        const blockClass = readBlockClass(block);
        problems.push(...collectDisabledClassProblems(block, blockClass), ...collectRouteWhenDisabledProblems(diagram, block, blockClass));
    }
    return problems;
}
