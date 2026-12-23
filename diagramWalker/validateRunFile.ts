// Checks a run file before a step: grammar rules, current block, and needed saved values.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { getNoteFileText, getNotePath } from "./notePath.ts";
import { CheckKind, parseCheckText } from "./parseCheckText.ts";
import { parseDiagram, parseNameList, type Block } from "./parseDiagram.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";
import type { WalkState } from "./walkState.ts";

export function validateDiagramPaths(diagramPaths: string[]): void {
    const checkedPaths: string[] = [];
    for (const diagramPath of diagramPaths) {
        if (checkedPaths.includes(diagramPath))
            continue;
        checkedPaths.push(diagramPath);
        const result = validateDiagramGrammar(diagramPath);
        if (result.problems.length > 0)
            throw new Error(`The diagram ${diagramPath} breaks the grammar rules:\n${result.problems.join("\n")}`);
    }
}

// The note lines, and the text of the prompt: file: the {name} marks of an Agent-task are in the file.
function listBlockTexts(block: Block, diagramPath: string): string[] {
    const texts = Object.values(block.notes);
    if (block.notes.prompt !== undefined)
        texts.push(readFileSync(getNotePath(dirname(diagramPath), getNoteFileText(block.notes.prompt)), "utf8"));
    return texts;
}

// function listNeededNames(block: Block): string[] {
function listNeededNames(block: Block, diagramPath: string): string[] {
    const names = parseNameList(block.notes.passes ?? "");
    // for (const noteText of Object.values(block.notes)) {
    for (const noteText of listBlockTexts(block, diagramPath)) {
        for (const match of noteText.matchAll(/\{(\w+)\}/g))
            names.push(match[1]);
    }
    const check = block.notes.check === undefined ? undefined : parseCheckText(block.notes.check.trim());
    const isNameCheck = check?.kind === CheckKind.IsEmpty || check?.kind === CheckKind.SeenBefore;
    if (isNameCheck)
        names.push(check?.savedValueName as string);
    return names;
}

function validateCurrentBlock(state: WalkState): void {
    const diagram = parseDiagram(readFileSync(state.diagramPath, "utf8"));
    const block = diagram.blocks[state.currentBlock];
    if (block === undefined)
        throw new Error(`The diagram ${state.diagramPath} no longer has the current block ${state.currentBlock}`);
    // for (const name of listNeededNames(block)) {
    for (const name of listNeededNames(block, state.diagramPath)) {
        if (state.savedValues[name] === undefined)
            throw new Error(`The block ${block.id} needs the saved value ${name}, and it has no value`);
    }
}

export function validateRunFile(runFile: WalkState[]): void {
    const diagramPaths: string[] = [];
    for (const state of runFile)
        diagramPaths.push(state.diagramPath);
    validateDiagramPaths(diagramPaths);
    for (const state of runFile)
        validateCurrentBlock(state);
}
