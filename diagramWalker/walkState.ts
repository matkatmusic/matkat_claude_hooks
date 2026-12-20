// The state of one walk. It lives in the <name>-run.json file between two commands.
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { formatShellWord } from "./formatShellWord.ts";

// The walker writes sessionId and isEnded only in the first object of the run file.
export interface WalkState {
    diagramPath: string;
    currentBlock: string;
    savedValues: Record<string, string[]>;
    // The sorted lines of each earlier visit, for each "was seen before" decision.
    seenLists: Record<string, string[][]>;
    visitCounts: Record<string, number>;
    sessionId?: string;
    isEnded?: boolean;
}

export interface ActiveWalk {
    runFilePath: string;
    diagramPath: string;
    currentBlockId: string;
    showCommand: string;
}

export function createWalkState(diagramPath: string, enterId: string): WalkState {
    return { diagramPath, currentBlock: enterId, savedValues: {}, seenLists: {}, visitCounts: {} };
}

export function readRunFile(runPath: string): WalkState[] {
    return JSON.parse(readFileSync(runPath, "utf8"));
}

export function writeRunFile(runPath: string, runFile: WalkState[]): void {
    const temporaryPath = `${runPath}.tmp`;
    writeFileSync(temporaryPath, JSON.stringify(runFile, null, 2));
    renameSync(temporaryPath, runPath);
}

// The --cwd word makes the show command find the run file of the project root from any shell folder.
function formatShowCommand(walkName: string, projectRoot: string): string {
    const showWords = ["bun", `--cwd=${projectRoot}`, join(import.meta.dirname, "walkDiagram.ts"), "show", walkName];
    const shellWords: string[] = [];
    for (const word of showWords)
        shellWords.push(formatShellWord(word));
    return shellWords.join(" ");
}

function readActiveWalk(runFilePath: string, sessionId: string, projectRoot: string): ActiveWalk | undefined {
    const runFile = readRunFile(runFilePath);
    if (runFile[0].sessionId !== sessionId)
        return undefined;
    if (runFile[0].isEnded)
        return undefined;
    const lastState = runFile[runFile.length - 1];
    const walkName = basename(runFilePath, "-run.json");
    // const showCommand = `bun ${join(import.meta.dirname, "walkDiagram.ts")} show ${walkName}`;
    const showCommand = formatShowCommand(walkName, projectRoot);
    return { runFilePath, diagramPath: lastState.diagramPath, currentBlockId: lastState.currentBlock, showCommand };
}

// The project root is three folders above a run file: <root>/.claude_hooks/diagramWalker/<name>-run.json. A removed run file is not an active walk.
export function listActiveWalksOfRunFiles(runFilePaths: string[], sessionId: string): ActiveWalk[] {
    const activeWalks: ActiveWalk[] = [];
    for (const runFilePath of runFilePaths) {
        if (!existsSync(runFilePath))
            continue;
        const activeWalk = readActiveWalk(runFilePath, sessionId, dirname(dirname(dirname(runFilePath))));
        if (activeWalk !== undefined)
            activeWalks.push(activeWalk);
    }
    return activeWalks;
}

export function listActiveWalks(projectRoot: string, sessionId: string): ActiveWalk[] {
    const walkFolder = join(projectRoot, ".claude_hooks", "diagramWalker");
    if (!existsSync(walkFolder))
        return [];
    const activeWalks: ActiveWalk[] = [];
    for (const fileName of readdirSync(walkFolder).sort()) {
        if (!fileName.endsWith("-run.json"))
            continue;
        const activeWalk = readActiveWalk(join(walkFolder, fileName), sessionId, projectRoot);
        if (activeWalk !== undefined)
            activeWalks.push(activeWalk);
    }
    return activeWalks;
}
