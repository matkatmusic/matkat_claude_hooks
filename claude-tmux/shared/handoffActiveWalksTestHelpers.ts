// test-helpers
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildAgentDiagramText, buildPromptNote, createWalkFolder } from "../../diagramWalker/walkDiagramTestHelpers.ts";
import { executeWalkerWithCwd } from "../../diagramWalker/walkRunFolderTestHelpers.ts";
import { createWalkState, writeRunFile as writeWalkRunFile } from "../../diagramWalker/walkState.ts";

// The walk is in a second repo and the chat runs in the first folder: the walker starts there with --cwd of the second repo.
export function startWalkInOtherRepo(chatRoot: string, sessionId: string): { repoFolder: string; runFilePath: string } {
    const { diagramPath, folder, runPath, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    const run = executeWalkerWithCwd(folder, ["start", diagramPath, walkName, `repoFolder=${folder}`], chatRoot, sessionId);
    if (run.status !== 0)
        throw new Error(`The walk did not start: ${run.stderr}`);
    return { repoFolder: folder, runFilePath: runPath };
}

export function createProjectRoot(): string {
    return mkdtempSync(join(tmpdir(), "handoff-walks-"));
}

export function writeRunFile(projectRoot: string, walkName: string, sessionId: string, isEnded: boolean): string {
    const walkFolder = join(projectRoot, ".claude_hooks", "diagramWalker");
    mkdirSync(walkFolder, { recursive: true });
    const runFilePath = join(walkFolder, `${walkName}-run.json`);
    const state = { ...createWalkState(`/diagrams/${walkName}.mmd`, `B_${walkName}`), sessionId, isEnded };
    writeWalkRunFile(runFilePath, [state]);
    return runFilePath;
}

export function writeHandoffFile(projectRoot: string, handoff: object): string {
    mkdirSync(join(projectRoot, ".idleState"), { recursive: true });
    const handoffFilePath = join(projectRoot, ".idleState", "2026-01-01-0000-abcdefgh.json");
    writeFileSync(handoffFilePath, JSON.stringify(handoff));
    return handoffFilePath;
}

export function readHandoffFile(handoffFilePath: string): Record<string, unknown> {
    return JSON.parse(readFileSync(handoffFilePath, "utf8"));
}
