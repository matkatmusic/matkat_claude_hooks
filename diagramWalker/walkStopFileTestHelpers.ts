// test-helpers Builds walks that stop in the folder of a test, and reads the stop file that the walker writes.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, buildPromptNote,createWalkFolder, executeWalkerRaw, getNoopRunNote, type TestBlock } from "./walkDiagramTestHelpers.ts";

export interface StopFileWalk {
    folder: string;
    diagramPath: string;
    walkName: string;
}

export function getRunFolder(folder: string): string {
    return join(folder, ".claude_hooks", "diagramWalker");
}

export function getStopFilePath(folder: string, walkName: string): string {
    return join(getRunFolder(folder), `${walkName}-stop.md`);
}

export function readStopFile(folder: string, walkName: string): string {
    return readFileSync(getStopFilePath(folder, walkName), "utf8");
}

export function listRunFolderNames(folder: string): string[] {
    return readdirSync(getRunFolder(folder)).sort();
}

// The folder gets a program that prints one line for each number from 1 to the first argument.
export function createStopFileWalk(diagramText: string, walkName: string = "test"): StopFileWalk {
    const { folder, diagramPath } = createWalkFolder(diagramText);
    writeFileSync(join(folder, "many.ts"), 'for (let lineNumber = 1; lineNumber <= Number(process.argv[2]); lineNumber++) console.log(`line ${lineNumber}`);\n');
    return { folder, diagramPath, walkName };
}

export function startStopFileWalk(walk: StopFileWalk, extraArguments: string[] = []): { status: number | null; stdout: string; stderr: string } {
    return executeWalkerRaw(["start", walk.diagramPath, walk.walkName, ...extraArguments], walk.folder);
}

export function nextStopFileWalk(walk: StopFileWalk, nextArguments: string[]): { status: number | null; stdout: string; stderr: string } {
    return executeWalkerRaw(["next", walk.walkName, ...nextArguments], walk.folder);
}

export function showStopFileWalk(walk: StopFileWalk): { status: number | null; stdout: string; stderr: string } {
    return executeWalkerRaw(["show", walk.walkName], walk.folder);
}

export function stopFileExists(walk: StopFileWalk): boolean {
    return existsSync(getStopFilePath(walk.folder, walk.walkName));
}

// Enter, a Command that prints many lines, an Agent-task that holds them in its instruction, the Command after it, and an exit.
export function buildManyLinesAgentDiagramText(lineCount: number): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: `run: bun many.ts ${lineCount}<br/>limit: 30<br/>saves: items` },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Fix each line:\n{items}") },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}

// Enter, a Command that prints many lines, and an exit whose result holds all of them.
export function buildManyLinesExitDiagramText(lineCount: number): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: `run: bun many.ts ${lineCount}<br/>limit: 30<br/>saves: items` },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Result lines:<br/>{items}" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_EXIT_COMPLETE"]]);
}

// Enter, an ask decision with the None of these fit choice that the grammar rules need, and two exits.
export function buildAskWithNoFitDiagramText(): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "Q_ASK", className: "Decision", label: "Fault in code?", note: "ask: Read {repoFolder}. Is the fault in the code?" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "Q_NONE", className: "None-fit-path", label: "None of these fit" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Yes end", note: "result: Fixed" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "No end", note: "result: Look" },
    ];
    const edges = [["B_START", "Q_ASK"], ["Q_ASK", "Q_Y"], ["Q_ASK", "Q_N"], ["Q_ASK", "Q_NONE"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"], ["Q_NONE", "B_EXIT_STOPPED"]];
    return buildDiagramText(blocks, edges);
}

// Two Agent-tasks, each followed by a Command.
export function buildTwoAgentsDiagramText(): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_FIRST", className: "Agent-task", label: "First", note: buildPromptNote("First instruction") },
        { id: "B_CHECK_ONE", className: "Command", label: "Check one", note: getNoopRunNote() },
        { id: "B_SECOND", className: "Agent-task", label: "Second", note: buildPromptNote("Second instruction") },
        { id: "B_CHECK_TWO", className: "Command", label: "Check two", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    const edges = [["B_START", "B_FIRST"], ["B_FIRST", "B_CHECK_ONE"], ["B_CHECK_ONE", "B_SECOND"], ["B_SECOND", "B_CHECK_TWO"], ["B_CHECK_TWO", "B_EXIT_COMPLETE"]];
    return buildDiagramText(blocks, edges);
}

// Enter, a disabled Command, an Agent-task, the Command after it, and an exit.
export function buildDisabledBeforeAgentDiagramText(): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_DIS", className: "Command", label: "Disabled", note: "run: bun lines.ts a<br/>limit: 5", enabled: false },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Work after the disabled block") },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_DIS"], ["B_DIS", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}
