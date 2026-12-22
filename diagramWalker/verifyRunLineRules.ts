// Grammar rules of the run: and arg: lines: a Command block starts one program with plain arguments.
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";
import { BlockClass, isBlockOfClass, Keyword, type RawBlock, type RawDiagram } from "./parseDiagram.ts";

function listRefusedRunTexts(): string[] {
    return [";", "&", "|", "<", ">", "`", "$("];
}

function listRunWords(runText: string): string[] {
    const words: string[] = [];
    for (const word of runText.split(" ")) {
        if (word !== "")
            words.push(word);
    }
    return words;
}

// function collectRefusedTextProblems(block: RawBlock, runText: string): string[] {
function collectRefusedTextProblems(block: RawBlock, runText: string): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const refusedText of listRefusedRunTexts()) {
        if (runText.includes(refusedText))
            problems.push({ text: `${block.id}: the run: line has the character ${refusedText}: a Command block starts one program`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Run } });
    }
    return problems;
}

// function collectRunnerProblems(block: RawBlock, runner: string): string[] {
function collectRunnerProblems(block: RawBlock, runner: string): PlacedLine[] {
    const isRunnerWord = /^[A-Za-z0-9._/-]+$/.test(runner);
    if (isRunnerWord)
        return [];
    return [{ text: `${block.id}: the first word of the run: line must hold only letters, digits and . _ - /`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Run } }];
}

function isSourceFile(diagramFolder: string, word: string): boolean {
    const sourcePath = resolve(diagramFolder, word);
    return existsSync(sourcePath) && statSync(sourcePath).isFile();
}

// function collectSourceFileProblems(block: RawBlock, diagramFolder: string, words: string[]): string[] {
function collectSourceFileProblems(block: RawBlock, diagramFolder: string, words: string[]): PlacedLine[] {
    if (words.length < 2)
        return [{ text: `${block.id}: the run: line needs a source file after the runner`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Run } }];
    if (isSourceFile(diagramFolder, words[1]))
        return [];
    return [{ text: `${block.id}: the second word of the run: line must be a source file that exists: ${words[1]}`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Run } }];
}

// function collectArgProblems(block: RawBlock): string[] {
function collectArgProblems(block: RawBlock): PlacedLine[] {
    if (block.notes.arg === undefined)
        return [];
    const argLines = block.notes.arg.split("\n");
    if (argLines.includes(""))
        return [{ text: `${block.id}: an arg: line needs text`, place: { blockId: block.id, part: PlacePart.NoteKeyword, name: Keyword.Arg } }];
    return [];
}

// function collectCommandBlockProblems(block: RawBlock, diagramFolder: string): string[] {
function collectCommandBlockProblems(block: RawBlock, diagramFolder: string): PlacedLine[] {
    const runText = block.notes.run;
    if (runText === undefined)
        return [];
    const words = listRunWords(runText);
    return [...collectRefusedTextProblems(block, runText), ...collectRunnerProblems(block, words[0] ?? ""), ...collectSourceFileProblems(block, diagramFolder, words), ...collectArgProblems(block)];
}

// The path of the source file starts at the folder of the diagram that holds the block.
// export function collectRunLineProblems(diagram: RawDiagram, diagramFolder: string): string[] {
export function collectRunLineProblems(diagram: RawDiagram, diagramFolder: string): PlacedLine[] {
    const problems: PlacedLine[] = [];
    for (const block of Object.values(diagram.blocks)) {
        if (isBlockOfClass(block, BlockClass.Command))
            problems.push(...collectCommandBlockProblems(block, diagramFolder));
    }
    return problems;
}
