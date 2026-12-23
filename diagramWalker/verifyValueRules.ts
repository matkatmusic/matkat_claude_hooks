// Grammar rules of saved values: marks, check names, returns names and Agent-task saves names.
import { BlockClass, isBlockOfClass, Keyword, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";
import { CheckKind, readBlockCheck } from "./parseCheckText.ts";
import { readPromptText } from "./verifyPromptRules.ts";
import { listBlockIdsOfClass } from "./verifyGraphRules.ts";
import type { KnownValues } from "./valueFlow.ts";

function listMarkNames(text: string): string[] {
    const names: string[] = [];
    for (const match of text.matchAll(/\{(\w+)\}/g))
        names.push(match[1]);
    return names;
}

// function listBlockMarkNames(block: RawBlock): string[] {
//     const texts = [block.notes.run, block.notes.arg, block.notes.do, block.notes.ask, block.notes.result];
//     const names: string[] = [];
//     for (const text of texts)
//         names.push(...listMarkNames(text ?? ""));
//     return names;
// }
function listBlockMarkNames(block: RawBlock, diagramFolder: string): { name: string; keyword: Keyword }[] {
    // const keywords = [Keyword.Run, Keyword.Arg, Keyword.Do, Keyword.Ask, Keyword.Result];
    const keywords = [Keyword.Run, Keyword.Arg, Keyword.Ask, Keyword.Result];
    const markNames: { name: string; keyword: Keyword }[] = [];
    for (const keyword of keywords) {
        for (const name of listMarkNames(block.notes[keyword] ?? ""))
            markNames.push({ name, keyword });
    }
    for (const name of listMarkNames(readPromptText(block, diagramFolder)))
        markNames.push({ name, keyword: Keyword.Prompt });
    return markNames;
}

// function listBlockCheckNames(block: RawBlock): string[] {
//     const parsedCheck = readBlockCheck(block);
//     const isNameCheck = parsedCheck?.kind === CheckKind.IsEmpty || parsedCheck?.kind === CheckKind.SeenBefore;
//     return isNameCheck ? [parsedCheck?.savedValueName as string] : [];
// }
function listBlockCheckNames(block: RawBlock): { name: string; keyword: Keyword }[] {
    const parsedCheck = readBlockCheck(block);
    const isNameCheck = parsedCheck?.kind === CheckKind.IsEmpty || parsedCheck?.kind === CheckKind.SeenBefore;
    return isNameCheck ? [{ name: parsedCheck?.savedValueName as string, keyword: Keyword.Check }] : [];
}

// function collectMissingValueProblems(block: RawBlock, knownNames: Set<string>): string[] {
//     const problems: string[] = [];
//     for (const name of [...listBlockMarkNames(block), ...listBlockCheckNames(block)]) {
//         const line = `${block.id}: {${name}} has no value on every path that leads to this block`;
//         if (!knownNames.has(name) && !problems.includes(line))
//             problems.push(line);
//     }
//     return problems;
// }
function collectMissingValueProblems(block: RawBlock, knownNames: Set<string>, diagramFolder: string): PlacedLine[] {
    const problems: PlacedLine[] = [];
    const seenTexts: string[] = [];
    for (const { name, keyword } of [...listBlockMarkNames(block, diagramFolder), ...listBlockCheckNames(block)]) {
        const line = `${block.id}: {${name}} has no value on every path that leads to this block`;
        if (!knownNames.has(name) && !seenTexts.includes(line)) {
            seenTexts.push(line);
            problems.push({ text: line, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: keyword } });
        }
    }
    return problems;
}

// function collectAgentTaskProblems(diagram: RawDiagram, agentTask: RawBlock): string[] {
function collectAgentTaskProblems(diagram: RawDiagram, agentTask: RawBlock): PlacedLine[] {
    const nextBlock = diagram.blocks[agentTask.nextIds[0]];
    // if (!isBlockOfClass(nextBlock, BlockClass.Command))
    //     return [`${agentTask.id}: the block directly after an Agent-task block must be a Command block`];
    if (!isBlockOfClass(nextBlock, BlockClass.Command)) {
        const text = `${agentTask.id}: the block directly after an Agent-task block must be a Command block`;
        if (agentTask.nextIds.length === 0)
            return [{ text, place: { blockId: agentTask.id, part: PlacePart.Declaration, name: null } }];
        return [{ text, place: { blockId: agentTask.id, part: PlacePart.Arrow, name: agentTask.nextIds[0] } }];
    }
    return collectUnsavedNameProblems(agentTask, nextBlock);
}

function collectUnsavedNameProblems(agentTask: RawBlock, nextBlock: RawBlock): PlacedLine[] {
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    // const runMarkNames = listMarkNames(nextBlock.notes.run ?? "");
    const runMarkNames = [...listMarkNames(nextBlock.notes.run ?? ""), ...listMarkNames(nextBlock.notes.arg ?? "")];
    for (const name of parseNameList(agentTask.notes.saves ?? "")) {
        if (!runMarkNames.includes(name)) {
            // problems.push(`${agentTask.id}: the saves: name ${name} is not a {saved value name} in the run: line of ${nextBlock.id}`);
            problems.push({
                text: `${agentTask.id}: the saves: name ${name} is not a {saved value name} in the run: line of ${nextBlock.id}`,
                place: { blockId: agentTask.id, part: PlacePart.NoteKeyword, name: Keyword.Saves },
            });
        }
    }
    return problems;
}

// function collectReturnsValueProblems(exitId: string, names: string[], knownNames: Set<string> | undefined): string[] {
function collectReturnsValueProblems(exitId: string, names: string[], knownNames: Set<string> | undefined): PlacedLine[] {
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    for (const name of names) {
        const hasNoValue = knownNames !== undefined && !knownNames.has(name);
        if (hasNoValue) {
            // problems.push(`${exitId}: returns: ${name} has no value on every path that leads to this exit block`);
            problems.push({
                text: `${exitId}: returns: ${name} has no value on every path that leads to this exit block`,
                place: { blockId: exitId, part: PlacePart.NoteKeyword, name: Keyword.Returns },
            });
        }
    }
    return problems;
}

function buildReturnsNamesProblem(exitBlock: RawBlock, firstExitId: string): PlacedLine {
    const text = `${exitBlock.id}: the returns: names differ from ${firstExitId}`;
    if (exitBlock.notes.returns === undefined)
        return { text, place: { blockId: exitBlock.id, part: PlacePart.Declaration, name: null } };
    return { text, place: { blockId: exitBlock.id, part: PlacePart.NoteKeyword, name: Keyword.Returns } };
}

// function collectReturnsProblems(diagram: RawDiagram, knownValues: KnownValues): string[] {
function collectReturnsProblems(diagram: RawDiagram, knownValues: KnownValues): PlacedLine[] {
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    const exitIds = [...listBlockIdsOfClass(diagram, BlockClass.ExitComplete), ...listBlockIdsOfClass(diagram, BlockClass.ExitStopped)];
    const firstNames = parseNameList(diagram.blocks[exitIds[0]]?.notes.returns ?? "");
    for (const id of exitIds) {
        const names = parseNameList(diagram.blocks[id].notes.returns ?? "");
        const hasSameNames = names.sort().join(",") === firstNames.sort().join(",");
        // problems.push(`${id}: the returns: names differ from ${exitIds[0]}`);
        if (!hasSameNames)
            problems.push(buildReturnsNamesProblem(diagram.blocks[id], exitIds[0]));
        problems.push(...collectReturnsValueProblems(id, names, knownValues[id]));
    }
    return problems;
}

// export function collectValueProblems(diagram: RawDiagram, knownValues: KnownValues): string[] {
export function collectValueProblems(diagram: RawDiagram, knownValues: KnownValues, diagramFolder: string): PlacedLine[] {
    // const problems: string[] = [];
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (knownValues[block.id] !== undefined)
            problems.push(...collectMissingValueProblems(block, knownValues[block.id], diagramFolder));
        if (isBlockOfClass(block, BlockClass.AgentTask))
            problems.push(...collectAgentTaskProblems(diagram, block));
    }
    return [...problems, ...collectReturnsProblems(diagram, knownValues)];
}
