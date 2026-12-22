// Grammar rules of decisions: choices, the four check forms, ask and None of these fit.
import { BlockClass, isBlockOfClass, Keyword, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { CheckKind, readBlockCheck } from "./parseCheckText.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";

function getNoneFitText(): string {
    return "None of these fit";
}

function isChoiceBlock(block: RawBlock): boolean {
    const isYesOrNo = isBlockOfClass(block, BlockClass.YesPath) || isBlockOfClass(block, BlockClass.NoPath);
    return isYesOrNo || isBlockOfClass(block, BlockClass.NoFitPath);
}

function listChoiceBlocks(diagram: RawDiagram, decision: RawBlock): RawBlock[] {
    const choices: RawBlock[] = [];
    for (const nextId of decision.nextIds) {
        if (diagram.blocks[nextId] !== undefined)
            choices.push(diagram.blocks[nextId]);
    }
    return choices;
}

// function collectChoiceProblems(diagram: RawDiagram, decision: RawBlock): string[] {
//     const problems: string[] = [];
//     const choices = listChoiceBlocks(diagram, decision);
//     for (const choice of choices) {
//         if (!isChoiceBlock(choice))
//             problems.push(`${decision.id}: an arrow of a decision must go to a choice block, and ${choice.id} is not one`);
//     }
//     if (choices.length < 2)
//         problems.push(`${decision.id}: a decision needs 2 or more choices and has ${choices.length}`);
//     return problems;
// }
function collectChoiceProblems(diagram: RawDiagram, decision: RawBlock): PlacedLine[] {
    const problems: PlacedLine[] = [];
    const choices = listChoiceBlocks(diagram, decision);
    for (const choice of choices) {
        if (!isChoiceBlock(choice))
            problems.push({ text: `${decision.id}: an arrow of a decision must go to a choice block, and ${choice.id} is not one`, place: { blockId: decision.id, part: PlacePart.Arrow, name: choice.id } });
    }
    if (choices.length < 2)
        problems.push({ text: `${decision.id}: a decision needs 2 or more choices and has ${choices.length}`, place: { blockId: decision.id, part: PlacePart.Declaration, name: null } });
    return problems;
}

// function collectSameTextProblems(diagram: RawDiagram, decision: RawBlock): string[] {
//     const problems: string[] = [];
//     const seenTexts: string[] = [];
//     for (const choice of listChoiceBlocks(diagram, decision)) {
//         if (seenTexts.includes(choice.label))
//             problems.push(`${decision.id}: two choices have the same text: ${choice.label}`);
//         seenTexts.push(choice.label);
//     }
//     return problems;
// }
function collectSameTextProblems(diagram: RawDiagram, decision: RawBlock): PlacedLine[] {
    const problems: PlacedLine[] = [];
    const seenTexts: string[] = [];
    for (const choice of listChoiceBlocks(diagram, decision)) {
        if (seenTexts.includes(choice.label))
            problems.push({ text: `${decision.id}: two choices have the same text: ${choice.label}`, place: { blockId: decision.id, part: PlacePart.Arrow, name: choice.id } });
        seenTexts.push(choice.label);
    }
    return problems;
}

// function collectVisitsToProblems(diagram: RawDiagram, decision: RawBlock, decisionName: string, visitLimitText: string): string[] {
//     const problems: string[] = [];
//     const isDecision = isBlockOfClass(diagram.blocks[decisionName], BlockClass.Decision);
//     if (!isDecision)
//         problems.push(`${decision.id}: the check names ${decisionName}, and that is no decision of this diagram`);
//     const isWholeNumber = /^[1-9]\d*$/.test(visitLimitText);
//     if (!isWholeNumber)
//         problems.push(`${decision.id}: the visit limit must be a whole number of 1 or more, and is: ${visitLimitText}`);
//     return problems;
// }
function collectVisitsToProblems(diagram: RawDiagram, decision: RawBlock, decisionName: string, visitLimitText: string): PlacedLine[] {
    const problems: PlacedLine[] = [];
    const isDecision = isBlockOfClass(diagram.blocks[decisionName], BlockClass.Decision);
    if (!isDecision)
        problems.push({ text: `${decision.id}: the check names ${decisionName}, and that is no decision of this diagram`, place: { blockId: decision.id, part: PlacePart.NoteKeyword, name: Keyword.Check } });
    const isWholeNumber = /^[1-9]\d*$/.test(visitLimitText);
    if (!isWholeNumber)
        problems.push({ text: `${decision.id}: the visit limit must be a whole number of 1 or more, and is: ${visitLimitText}`, place: { blockId: decision.id, part: PlacePart.NoteKeyword, name: Keyword.Check } });
    return problems;
}

// function collectYesAndNoProblems(diagram: RawDiagram, decision: RawBlock): string[] {
//     const texts: string[] = [];
//     for (const choice of listChoiceBlocks(diagram, decision))
//         texts.push(choice.label);
//     if (texts.sort().join(",") === "No,Yes")
//         return [];
//     return [`${decision.id}: the choices of a check: decision must be exactly Yes and No`];
// }
function collectYesAndNoProblems(diagram: RawDiagram, decision: RawBlock): PlacedLine[] {
    const texts: string[] = [];
    for (const choice of listChoiceBlocks(diagram, decision))
        texts.push(choice.label);
    if (texts.sort().join(",") === "No,Yes")
        return [];
    return [{ text: `${decision.id}: the choices of a check: decision must be exactly Yes and No`, place: { blockId: decision.id, part: PlacePart.Declaration, name: null } }];
}

// function collectCheckProblems(diagram: RawDiagram, decision: RawBlock): string[] {
//     const parsedCheck = readBlockCheck(decision);
//     if (parsedCheck === undefined)
//         return [`${decision.id}: the check: text is none of the 4 forms: ${decision.notes.check}`];
//     const problems = collectYesAndNoProblems(diagram, decision);
//     if (parsedCheck.kind === CheckKind.VisitsTo)
//         problems.push(...collectVisitsToProblems(diagram, decision, parsedCheck.decisionName as string, parsedCheck.visitLimitText as string));
//     return problems;
// }
function collectCheckProblems(diagram: RawDiagram, decision: RawBlock): PlacedLine[] {
    const parsedCheck = readBlockCheck(decision);
    if (parsedCheck === undefined)
        return [{ text: `${decision.id}: the check: text is none of the 4 forms: ${decision.notes.check}`, place: { blockId: decision.id, part: PlacePart.NoteKeyword, name: Keyword.Check } }];
    const problems = collectYesAndNoProblems(diagram, decision);
    if (parsedCheck.kind === CheckKind.VisitsTo)
        problems.push(...collectVisitsToProblems(diagram, decision, parsedCheck.decisionName as string, parsedCheck.visitLimitText as string));
    return problems;
}

// function collectAskProblems(diagram: RawDiagram, decision: RawBlock): string[] {
//     for (const choice of listChoiceBlocks(diagram, decision)) {
//         const hasNoneFitClass = isBlockOfClass(choice, BlockClass.NoFitPath);
//         const hasNoneFitText = choice.label === getNoneFitText();
//         if (hasNoneFitClass && hasNoneFitText)
//             return [];
//     }
//     return [`${decision.id}: an ask: decision needs a choice with the text ${getNoneFitText()} and the class None-fit-path`];
// }
function collectAskProblems(diagram: RawDiagram, decision: RawBlock): PlacedLine[] {
    for (const choice of listChoiceBlocks(diagram, decision)) {
        const hasNoneFitClass = isBlockOfClass(choice, BlockClass.NoFitPath);
        const hasNoneFitText = choice.label === getNoneFitText();
        if (hasNoneFitClass && hasNoneFitText)
            return [];
    }
    return [{ text: `${decision.id}: an ask: decision needs a choice with the text ${getNoneFitText()} and the class None-fit-path`, place: { blockId: decision.id, part: PlacePart.Declaration, name: null } }];
}

// function collectNoneFitRouteProblems(diagram: RawDiagram, noneFitBlock: RawBlock): string[] {
//     const nextBlock = diagram.blocks[noneFitBlock.nextIds[0]];
//     if (isBlockOfClass(nextBlock, BlockClass.ExitStopped))
//         return [];
//     return [`${noneFitBlock.id}: a None-fit-path block must lead to an Exit-stopped block`];
// }
function collectNoneFitRouteProblems(diagram: RawDiagram, noneFitBlock: RawBlock): PlacedLine[] {
    const nextBlock = diagram.blocks[noneFitBlock.nextIds[0]];
    if (isBlockOfClass(nextBlock, BlockClass.ExitStopped))
        return [];
    const text = `${noneFitBlock.id}: a None-fit-path block must lead to an Exit-stopped block`;
    if (noneFitBlock.nextIds.length === 0)
        return [{ text, place: { blockId: noneFitBlock.id, part: PlacePart.Declaration, name: null } }];
    return [{ text, place: { blockId: noneFitBlock.id, part: PlacePart.Arrow, name: noneFitBlock.nextIds[0] } }];
}

// export function collectDecisionProblems(diagram: RawDiagram): string[] {
export function collectDecisionProblems(diagram: RawDiagram): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (isBlockOfClass(block, BlockClass.NoFitPath))
            problems.push(...collectNoneFitRouteProblems(diagram, block));
        if (!isBlockOfClass(block, BlockClass.Decision))
            continue;
        problems.push(...collectChoiceProblems(diagram, block), ...collectSameTextProblems(diagram, block));
        if (block.notes.check !== undefined)
            problems.push(...collectCheckProblems(diagram, block));
        if (block.notes.ask !== undefined)
            problems.push(...collectAskProblems(diagram, block));
    }
    return problems;
}
