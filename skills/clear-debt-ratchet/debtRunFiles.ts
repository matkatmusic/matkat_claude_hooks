import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { readRunFile } from "../../diagramWalker/walkState.ts";

export interface WalkEnd {
    isEnded: boolean;
    currentBlock: string;
}

function listRunFilePaths(runFolder: string): string[] {
    const runFilePaths: string[] = [];
    for (const fileName of readdirSync(runFolder)) {
        const isRunFile = fileName.endsWith("-run.json");
        if (isRunFile)
            runFilePaths.push(join(runFolder, fileName));
    }
    return runFilePaths;
}

export function findNewestRunFile(runFolder: string, sinceMilliseconds: number): string | undefined {
    if (!existsSync(runFolder))
        return undefined;
    let newestPath: string | undefined = undefined;
    let newestMilliseconds = sinceMilliseconds;
    for (const runPath of listRunFilePaths(runFolder)) {
        const modifiedMilliseconds = statSync(runPath).mtimeMs;
        if (modifiedMilliseconds >= newestMilliseconds) {
            newestPath = runPath;
            newestMilliseconds = modifiedMilliseconds;
        }
    }
    return newestPath;
}

// The walker writes a run file in one step (a temporary file, then a rename), so a half written file is not valid JSON and throws here.
export function readWalkEnd(runPath: string): WalkEnd {
    const runFile = readRunFile(runPath);
    const firstState = Array.isArray(runFile) ? runFile[0] : undefined;
    if (firstState === undefined)
        throw new Error(`The run file ${runPath} holds no walk state`);
    const isEndedBoolean = typeof firstState.isEnded === "boolean";
    const isBlockText = typeof firstState.currentBlock === "string";
    if (!isEndedBoolean || !isBlockText)
        throw new Error(`The first walk state of ${runPath} needs the fields isEnded and currentBlock`);
    return { isEnded: firstState.isEnded as boolean, currentBlock: firstState.currentBlock };
}
