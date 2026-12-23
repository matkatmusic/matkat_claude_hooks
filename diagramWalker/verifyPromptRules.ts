// Grammar rules of the prompt: line of an Agent-task block: its file exists and holds text.
import { existsSync, readFileSync } from "node:fs";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";
import { getNoteFileText, getNotePath } from "./notePath.ts";
import { BlockClass, isBlockOfClass, Keyword, type RawBlock, type RawDiagram } from "./parseDiagram.ts";

// "" when the block has no prompt file to read.
export function readPromptText(block: RawBlock, diagramFolder: string): string {
    const fileText = getNoteFileText(block.notes.prompt);
    const hasNoPromptFile = !isBlockOfClass(block, BlockClass.AgentTask) || fileText === "";
    if (hasNoPromptFile)
        return "";
    const promptPath = getNotePath(diagramFolder, fileText);
    return existsSync(promptPath) ? readFileSync(promptPath, "utf8") : "";
}

function collectFileProblems(block: RawBlock, diagramFolder: string): PlacedLine[] {
    const fileText = getNoteFileText(block.notes.prompt);
    if (fileText === "")
        return [];
    const place = { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Prompt };
    if (!existsSync(getNotePath(diagramFolder, fileText)))
        return [{ text: `${block.id}: the prompt: file ${fileText} does not exist`, place }];
    const isEmpty = readPromptText(block, diagramFolder).trim() === "";
    if (isEmpty)
        return [{ text: `${block.id}: the prompt: file ${fileText} is empty`, place }];
    return [];
}

export function collectPromptProblems(diagram: RawDiagram, diagramFolder: string): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (isBlockOfClass(block, BlockClass.AgentTask))
            problems.push(...collectFileProblems(block, diagramFolder));
    }
    return problems;
}
