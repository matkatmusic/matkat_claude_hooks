// Grammar rules that look at one block at a time: class, keywords, arrows out, run and limit.
import { BlockClass, Keyword, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";

function listAllowedKeywords(blockClass: BlockClass): Keyword[] {
    const allowedKeywordsByClass: Record<BlockClass, Keyword[]> = {
        [BlockClass.Enter]: [Keyword.Needs],
        [BlockClass.Command]: [Keyword.Run, Keyword.Arg, Keyword.ArgOff, Keyword.Saves, Keyword.Limit, Keyword.Forgets],
        // [BlockClass.AgentTask]: [Keyword.Do, Keyword.Prompt, Keyword.Saves, Keyword.Forgets],
        [BlockClass.AgentTask]: [Keyword.Prompt, Keyword.Saves, Keyword.Forgets],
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

// function collectClassProblems(block: RawBlock): string[] {
//     if (block.classNames.length === 0)
//         return [`${block.id}: the block has no class`];
//     if (block.classNames.length > 1)
//         return [`${block.id}: the block has more than one class: ${block.classNames.join(", ")}`];
//     if (readBlockClass(block) === undefined)
//         return [`${block.id}: the class ${block.classNames[0]} is not in the Block kinds table`];
//     return [];
// }
function collectClassProblems(block: RawBlock): PlacedLine[] {
    if (block.classNames.length === 0)
        return [{ text: `${block.id}: the block has no class`, place: { blockId: block.id, part: PlacePart.ClassLine, name: null } }];
    if (block.classNames.length > 1)
        return [{ text: `${block.id}: the block has more than one class: ${block.classNames.join(", ")}`, place: { blockId: block.id, part: PlacePart.ClassLine, name: null } }];
    if (readBlockClass(block) === undefined)
        return [{ text: `${block.id}: the class ${block.classNames[0]} is not in the Block kinds table`, place: { blockId: block.id, part: PlacePart.ClassLine, name: null } }];
    return [];
}

// function collectStrayLineProblems(block: RawBlock): string[] {
//     const problems: string[] = [];
//     for (const line of block.strayLines)
//         problems.push(`${block.id}: this note line has no keyword before it: ${line}`);
//     return problems;
// }
function collectStrayLineProblems(block: RawBlock): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const line of block.strayLines)
        problems.push({ text: `${block.id}: this note line has no keyword before it: ${line}`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: null } });
    return problems;
}

// function collectKeywordProblems(block: RawBlock, blockClass: BlockClass): string[] {
//     const problems: string[] = [];
//     for (const keyword of Object.keys(block.notes)) {
//         const isAllowed = listAllowedKeywords(blockClass).includes(keyword as Keyword);
//         if (!isAllowed)
//             problems.push(`${block.id}: the class ${blockClass} does not allow the keyword ${keyword}:`);
//     }
//     return problems;
// }
function collectKeywordProblems(block: RawBlock, blockClass: BlockClass): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const keyword of Object.keys(block.notes)) {
        const isAllowed = listAllowedKeywords(blockClass).includes(keyword as Keyword);
        // if (!isAllowed)
        //     problems.push({ text: `${block.id}: the class ${blockClass} does not allow the keyword ${keyword}:`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: keyword } });
        if (!isAllowed)
            problems.push({ text: `${block.id}: ${formatKeywordProblem(blockClass, keyword as Keyword)}`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: keyword } });
    }
    return problems;
}

function formatKeywordProblem(blockClass: BlockClass, keyword: Keyword): string {
    if (keyword === Keyword.Do)
        return "the do: line is not allowed. Use a prompt: <file> line.";
    return `the class ${blockClass} does not allow the keyword ${keyword}:`;
}

// function collectDecisionKeywordProblems(block: RawBlock): string[] {
//     const hasCheck = block.notes.check !== undefined;
//     const hasAsk = block.notes.ask !== undefined;
//     if (hasCheck === hasAsk)
//         return [`${block.id}: a decision needs exactly one check: line or ask: line`];
//     return [];
// }
function collectDecisionKeywordProblems(block: RawBlock): PlacedLine[] {
    const hasCheck = block.notes.check !== undefined;
    const hasAsk = block.notes.ask !== undefined;
    if (hasCheck === hasAsk)
        return [{ text: `${block.id}: a decision needs exactly one check: line or ask: line`, place: { blockId: block.id, part: PlacePart.Declaration, name: null } }];
    return [];
}

// function collectArrowProblems(block: RawBlock, blockClass: BlockClass): string[] {
//     const expectedCount = getArrowsOutCount(blockClass);
//     const actualCount = block.nextIds.length;
//     const isCountAccepted = expectedCount === undefined || expectedCount === actualCount;
//     if (isCountAccepted)
//         return [];
//     return [`${block.id}: the block needs ${expectedCount} arrows out and has ${actualCount}`];
// }
function collectArrowProblems(block: RawBlock, blockClass: BlockClass): PlacedLine[] {
    const expectedCount = getArrowsOutCount(blockClass);
    const actualCount = block.nextIds.length;
    const isCountAccepted = expectedCount === undefined || expectedCount === actualCount;
    if (isCountAccepted)
        return [];
    return [{ text: `${block.id}: the block needs ${expectedCount} arrows out and has ${actualCount}`, place: { blockId: block.id, part: PlacePart.Declaration, name: null } }];
}

// function collectLimitProblems(block: RawBlock): string[] {
//     const limitText = block.notes.limit;
//     if (limitText === undefined)
//         return block.notes.run === undefined ? [] : [`${block.id}: the run: line needs a limit: line`];
//     const isWholeNumber = /^[1-9]\d*$/.test(limitText);
//     if (isWholeNumber)
//         return [];
//     return [`${block.id}: the limit: line must be a whole number of 1 or more, and is: ${limitText}`];
// }
function collectLimitProblems(block: RawBlock): PlacedLine[] {
    const limitText = block.notes.limit;
    if (limitText === undefined) {
        if (block.notes.run === undefined)
            return [];
        return [{ text: `${block.id}: the run: line needs a limit: line`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Run } }];
    }
    const isWholeNumber = /^[1-9]\d*$/.test(limitText);
    if (isWholeNumber)
        return [];
    return [{ text: `${block.id}: the limit: line must be a whole number of 1 or more, and is: ${limitText}`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Limit } }];
}

// function collectCommandProblems(block: RawBlock): string[] {
//     const problems: string[] = [];
//     problems.push(...collectLimitProblems(block));
//     const savedNames = parseNameList(block.notes.saves ?? "");
//     const hasSaves = block.notes.saves !== undefined;
//     if (hasSaves && savedNames.length !== 1)
//         problems.push(`${block.id}: the saves: line of a Command block needs exactly one name`);
//     return problems;
// }
function collectCommandProblems(block: RawBlock): PlacedLine[] {
    const problems: PlacedLine[] = [];
    problems.push(...collectLimitProblems(block));
    const savedNames = parseNameList(block.notes.saves ?? "");
    const hasSaves = block.notes.saves !== undefined;
    if (hasSaves && savedNames.length !== 1)
        problems.push({ text: `${block.id}: the saves: line of a Command block needs exactly one name`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Saves } });
    return problems;
}

function getRequiredKeyword(blockClass: BlockClass): Keyword | undefined {
    const requiredKeywordByClass: Partial<Record<BlockClass, Keyword>> = {
        [BlockClass.Command]: Keyword.Run,
        // [BlockClass.AgentTask]: Keyword.Do,
        [BlockClass.AgentTask]: Keyword.Prompt,
        [BlockClass.Call]: Keyword.Call,
        [BlockClass.ExitComplete]: Keyword.Result,
        [BlockClass.ExitStopped]: Keyword.Result,
    };
    return requiredKeywordByClass[blockClass];
}

// function collectRequiredKeywordProblems(block: RawBlock, blockClass: BlockClass): string[] {
//     const requiredKeyword = getRequiredKeyword(blockClass);
//     if (requiredKeyword === undefined)
//         return [];
//     const lineText = block.notes[requiredKeyword] ?? "";
//     if (lineText.trim() !== "")
//         return [];
//     return [`${block.id}: the class ${blockClass} needs a ${requiredKeyword}: line`];
// }
function collectRequiredKeywordProblems(block: RawBlock, blockClass: BlockClass): PlacedLine[] {
    // const requiredKeyword = getRequiredKeyword(blockClass);
    // const isPromptBlock = blockClass === BlockClass.AgentTask && block.notes.prompt !== undefined;
    // const requiredKeyword = isPromptBlock ? Keyword.Prompt : getRequiredKeyword(blockClass);
    const requiredKeyword = getRequiredKeyword(blockClass);
    if (requiredKeyword === undefined)
        return [];
    const lineText = block.notes[requiredKeyword];
    if (lineText === undefined) {
        // the do: problem already tells the user to add the prompt: line
        const isDoBlock = blockClass === BlockClass.AgentTask && block.notes.do !== undefined;
        if (isDoBlock)
            return [];
        // const otherLineText = blockClass === BlockClass.AgentTask ? " or a prompt: line" : "";
        // return [{ text: `${block.id}: the class ${blockClass} needs a ${requiredKeyword}: line${otherLineText}`, place: { blockId: block.id, part: PlacePart.Declaration, name: null } }];
        return [{ text: `${block.id}: the class ${blockClass} needs a ${requiredKeyword}: line`, place: { blockId: block.id, part: PlacePart.Declaration, name: null } }];
    }
    if (lineText.trim() !== "")
        return [];
    return [{ text: `${block.id}: the class ${blockClass} needs a ${requiredKeyword}: line`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: requiredKeyword } }];
}

// function collectTwoTextProblems(block: RawBlock): PlacedLine[] {
//     const hasDo = block.notes.do !== undefined;
//     const hasPrompt = block.notes.prompt !== undefined;
//     if (hasDo && hasPrompt)
//         return [{ text: `${block.id}: the class Agent-task needs a do: line or a prompt: line, not both`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Prompt } }];
//     return [];
// }

// function collectBlockClassProblems(block: RawBlock, blockClass: BlockClass): string[] {
//     const problems = [...collectKeywordProblems(block, blockClass), ...collectArrowProblems(block, blockClass), ...collectRequiredKeywordProblems(block, blockClass)];
function collectBlockClassProblems(block: RawBlock, blockClass: BlockClass): PlacedLine[] {
    const problems = [...collectKeywordProblems(block, blockClass), ...collectArrowProblems(block, blockClass), ...collectRequiredKeywordProblems(block, blockClass)];
    if (blockClass === BlockClass.Decision)
        problems.push(...collectDecisionKeywordProblems(block));
    if (blockClass === BlockClass.Command)
        problems.push(...collectCommandProblems(block));
    // if (blockClass === BlockClass.AgentTask)
    //     problems.push(...collectTwoTextProblems(block));
    return problems;
}

// export function collectBlockProblems(diagram: RawDiagram): string[] {
//     const problems: string[] = [];
export function collectBlockProblems(diagram: RawDiagram): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        problems.push(...collectClassProblems(block), ...collectStrayLineProblems(block));
        const blockClass = readBlockClass(block);
        if (blockClass !== undefined)
            problems.push(...collectBlockClassProblems(block, blockClass));
    }
    for (const id of diagram.unlabeledIds)
        problems.push({ text: `${id}: this block has no label line`, place: { blockId: id, part: PlacePart.Declaration, name: null } });
    return problems;
}
