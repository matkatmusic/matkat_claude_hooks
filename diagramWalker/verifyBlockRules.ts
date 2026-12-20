// Grammar rules that look at one block at a time: class, keywords, arrows out, run and limit.
import { BlockClass, Keyword, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";

function listAllowedKeywords(blockClass: BlockClass): Keyword[] {
    const allowedKeywordsByClass: Record<BlockClass, Keyword[]> = {
        [BlockClass.Enter]: [Keyword.Needs],
        [BlockClass.Command]: [Keyword.Run, Keyword.Arg, Keyword.ArgOff, Keyword.Saves, Keyword.Limit, Keyword.Forgets],
        [BlockClass.AgentTask]: [Keyword.Do, Keyword.Saves, Keyword.Forgets],
        [BlockClass.Call]: [Keyword.Call, Keyword.Passes],
        [BlockClass.Decision]: [Keyword.Check, Keyword.Ask],
        [BlockClass.YesPath]: [],
        [BlockClass.NoPath]: [],
        [BlockClass.NoFitPath]: [],
        [BlockClass.ExitComplete]: [Keyword.Result, Keyword.Returns],
        [BlockClass.ExitStopped]: [Keyword.Result, Keyword.Returns],
    };
    return allowedKeywordsByClass[blockClass];
}

// A decision has no fixed number: its arrows are the choices.
function getArrowsOutCount(blockClass: BlockClass): number | undefined {
    const arrowsOutByClass: Partial<Record<BlockClass, number>> = {
        [BlockClass.Enter]: 1,
        [BlockClass.Command]: 1,
        [BlockClass.AgentTask]: 1,
        [BlockClass.Call]: 1,
        [BlockClass.YesPath]: 1,
        [BlockClass.NoPath]: 1,
        [BlockClass.NoFitPath]: 1,
        [BlockClass.ExitComplete]: 0,
        [BlockClass.ExitStopped]: 0,
    };
    return arrowsOutByClass[blockClass];
}

export function readBlockClass(block: RawBlock): BlockClass | undefined {
    const isOneClass = block.classNames.length === 1;
    const isKnownClass = Object.values(BlockClass).includes(block.classNames[0] as BlockClass);
    if (isOneClass && isKnownClass)
        return block.classNames[0] as BlockClass;
    return undefined;
}

function collectClassProblems(block: RawBlock): string[] {
    if (block.classNames.length === 0)
        return [`${block.id}: the block has no class`];
    if (block.classNames.length > 1)
        return [`${block.id}: the block has more than one class: ${block.classNames.join(", ")}`];
    if (readBlockClass(block) === undefined)
        return [`${block.id}: the class ${block.classNames[0]} is not in the Block kinds table`];
    return [];
}

function collectStrayLineProblems(block: RawBlock): string[] {
    const problems: string[] = [];
    for (const line of block.strayLines)
        problems.push(`${block.id}: this note line has no keyword before it: ${line}`);
    return problems;
}

function collectKeywordProblems(block: RawBlock, blockClass: BlockClass): string[] {
    const problems: string[] = [];
    for (const keyword of Object.keys(block.notes)) {
        const isAllowed = listAllowedKeywords(blockClass).includes(keyword as Keyword);
        if (!isAllowed)
            problems.push(`${block.id}: the class ${blockClass} does not allow the keyword ${keyword}:`);
    }
    return problems;
}

function collectDecisionKeywordProblems(block: RawBlock): string[] {
    const hasCheck = block.notes.check !== undefined;
    const hasAsk = block.notes.ask !== undefined;
    if (hasCheck === hasAsk)
        return [`${block.id}: a decision needs exactly one check: line or ask: line`];
    return [];
}

function collectArrowProblems(block: RawBlock, blockClass: BlockClass): string[] {
    const expectedCount = getArrowsOutCount(blockClass);
    const actualCount = block.nextIds.length;
    const isCountAccepted = expectedCount === undefined || expectedCount === actualCount;
    if (isCountAccepted)
        return [];
    return [`${block.id}: the block needs ${expectedCount} arrows out and has ${actualCount}`];
}

function collectLimitProblems(block: RawBlock): string[] {
    const limitText = block.notes.limit;
    if (limitText === undefined)
        return block.notes.run === undefined ? [] : [`${block.id}: the run: line needs a limit: line`];
    const isWholeNumber = /^[1-9]\d*$/.test(limitText);
    if (isWholeNumber)
        return [];
    return [`${block.id}: the limit: line must be a whole number of 1 or more, and is: ${limitText}`];
}

function collectCommandProblems(block: RawBlock): string[] {
    const problems: string[] = [];
    problems.push(...collectLimitProblems(block));
    const savedNames = parseNameList(block.notes.saves ?? "");
    const hasSaves = block.notes.saves !== undefined;
    if (hasSaves && savedNames.length !== 1)
        problems.push(`${block.id}: the saves: line of a Command block needs exactly one name`);
    return problems;
}

function getRequiredKeyword(blockClass: BlockClass): Keyword | undefined {
    const requiredKeywordByClass: Partial<Record<BlockClass, Keyword>> = {
        [BlockClass.Command]: Keyword.Run,
        [BlockClass.AgentTask]: Keyword.Do,
        [BlockClass.Call]: Keyword.Call,
        [BlockClass.ExitComplete]: Keyword.Result,
        [BlockClass.ExitStopped]: Keyword.Result,
    };
    return requiredKeywordByClass[blockClass];
}

function collectRequiredKeywordProblems(block: RawBlock, blockClass: BlockClass): string[] {
    const requiredKeyword = getRequiredKeyword(blockClass);
    if (requiredKeyword === undefined)
        return [];
    const lineText = block.notes[requiredKeyword] ?? "";
    if (lineText.trim() !== "")
        return [];
    return [`${block.id}: the class ${blockClass} needs a ${requiredKeyword}: line`];
}

function collectBlockClassProblems(block: RawBlock, blockClass: BlockClass): string[] {
    const problems = [...collectKeywordProblems(block, blockClass), ...collectArrowProblems(block, blockClass), ...collectRequiredKeywordProblems(block, blockClass)];
    if (blockClass === BlockClass.Decision)
        problems.push(...collectDecisionKeywordProblems(block));
    if (blockClass === BlockClass.Command)
        problems.push(...collectCommandProblems(block));
    return problems;
}

export function collectBlockProblems(diagram: RawDiagram): string[] {
    const problems: string[] = [];
    for (const block of Object.values(diagram.blocks)) {
        problems.push(...collectClassProblems(block), ...collectStrayLineProblems(block));
        const blockClass = readBlockClass(block);
        if (blockClass !== undefined)
            problems.push(...collectBlockClassProblems(block, blockClass));
    }
    for (const id of diagram.unlabeledIds)
        problems.push(`${id}: this block has no label line`);
    return problems;
}
