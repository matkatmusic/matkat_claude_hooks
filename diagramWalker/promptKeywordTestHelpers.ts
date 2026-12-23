// test-helpers Writes an Agent-task diagram and its prompt file in one folder, then checks or walks it.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseDiagram } from "./parseDiagram.ts";
import { validateDiagramGrammar, type VerifyResult } from "./verifyDiagramGrammar.ts";
import { buildAgentDiagramText, createWalkFolder } from "./walkDiagramTestHelpers.ts";
import { createWalkState } from "./walkState.ts";
import { executeWalkToStop } from "./walkSteps.ts";

export interface PromptFolder {
    folder: string;
    diagramPath: string;
    diagramText: string;
}

// promptText undefined: no prompt file is written.
export function createPromptFolder(agentNote: string, promptText?: string, promptName = "work.md"): PromptFolder {
    const diagramText = buildAgentDiagramText(agentNote);
    const { folder, diagramPath } = createWalkFolder(diagramText);
    if (promptText !== undefined)
        writeFileSync(join(folder, promptName), promptText);
    return { folder, diagramPath, diagramText };
}

export function validatePromptNote(agentNote: string, promptText?: string): VerifyResult {
    return validateDiagramGrammar(createPromptFolder(agentNote, promptText).diagramPath);
}

export function computePromptInstruction(promptFolder: PromptFolder): string {
    const diagram = parseDiagram(promptFolder.diagramText);
    const state = createWalkState(promptFolder.diagramPath, diagram.enterId);
    state.savedValues.repoFolder = ["/my repo"];
    return executeWalkToStop(diagram, state, promptFolder.folder).instruction;
}

export function createFolderAsPromptFile(): PromptFolder {
    const promptFolder = createPromptFolder("prompt: work.md");
    mkdirSync(join(promptFolder.folder, "work.md"));
    return promptFolder;
}
