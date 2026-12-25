#!/usr/bin/env bun
// Usage: bun walkDiagram.ts start | next | show. The commands are in grammar.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { findProjectRoot } from "./findProjectRoot.ts";
import { formatShortStopLines, formatStopFileLines } from "./formatStopLines.ts";
import { parseDiagram, parseNameList, Keyword } from "./parseDiagram.ts";
import { validateDiagramPaths, validateRunFile } from "./validateRunFile.ts";
import { registerRunFile } from "./walkRunFileList.ts";
import { createWalkWorktree } from "./walkWorktree.ts";
import { executeRunFileNextStep, executeRunFileToStop } from "./walkCalls.ts";
import { StopKind, type AgentInput, type Stop } from "./walkSteps.ts";
import { createWalkState, readRunFile, writeRunFile, type WalkState } from "./walkState.ts";
import { appendWalkerLog, initWalkerLog } from "./walkerLog.ts";

// function printStop(stop: Stop, runPath: string): void {
//     for (const line of formatStopLines(stop, runPath, import.meta.filename))
//         console.log(line);
// }
// function printStop(stop: Stop, walkName: string): void {
//     const projectRoot = findProjectRoot(process.cwd());
//     for (const line of formatStopLines(stop, walkName, import.meta.filename, projectRoot))
//         console.log(line);
// }
// function printStop(stop: Stop, walkName: string): void {
//     const projectRoot = findProjectRoot(process.cwd());
//     const stopFilePath = join(projectRoot, ".claude_hooks", "diagramWalker", `${walkName}-stop.md`);
//     mkdirSync(dirname(stopFilePath), { recursive: true });
//     writeFileSync(stopFilePath, `${formatStopFileLines(stop, walkName, import.meta.filename, projectRoot).join("\n")}\n`);
//     for (const line of formatShortStopLines(stop, stopFilePath))
//         console.log(line);
// }

// Only run chats set the limit: printed text saves a chat the request that reads the stop file.
function isShortEnoughToPrint(stopText: string): boolean {
    const limitText = process.env.CLAUDE_HOOKS_WALKER_INLINE_LIMIT;
    if (limitText === undefined)
        return false;
    return Buffer.byteLength(stopText) <= Number(limitText);
}

function printStop(stop: Stop, walkName: string): void {
    const projectRoot = findProjectRoot(process.cwd());
    const stopFilePath = join(projectRoot, ".claude_hooks", "diagramWalker", `${walkName}-stop.md`);
    mkdirSync(dirname(stopFilePath), { recursive: true });
    const stopText = formatStopFileLines(stop, walkName, import.meta.filename, projectRoot).join("\n");
    writeFileSync(stopFilePath, `${stopText}\n`);
    if (isShortEnoughToPrint(stopText)) {
        console.log(stopText);
        appendWalkerLog(stopText);
        return;
    }
    const shortText = formatShortStopLines(stop, stopFilePath).join("\n");
    console.log(shortText);
    // the chat reads the stop file next, so the log holds its text too
    appendWalkerLog(`${shortText}\n${stopText}`);
}

function readSessionId(): string {
    const sessionId = process.env.CLAUDE_CODE_SESSION_ID;
    if (sessionId === undefined)
        throw new Error("The environment variable CLAUDE_CODE_SESSION_ID is not set");
    return sessionId;
}

function computeRunPath(walkName: string): string {
    const projectRoot = findProjectRoot(process.cwd());
    return join(projectRoot, ".claude_hooks", "diagramWalker", `${walkName}-run.json`);
}

function saveRunFile(runPath: string, runFile: WalkState[], stop: Stop): void {
    if (stop.kind === StopKind.Exit)
        runFile[0].isEnded = true;
    mkdirSync(dirname(runPath), { recursive: true });
    writeRunFile(runPath, runFile);
    registerRunFile(readSessionId(), runPath);
}

function storeNeedsValues(needsNote: string, valueArguments: string[], state: WalkState): void {
    const values: Record<string, string> = {};
    for (const valueArgument of valueArguments) {
        const equalsPlace = valueArgument.indexOf("=");
        values[valueArgument.slice(0, equalsPlace)] = valueArgument.slice(equalsPlace + 1);
    }
    for (const entry of parseNameList(needsNote)) {
        const [name, defaultValue] = entry.split("=");
        const value = values[name.trim()] ?? defaultValue?.trim();
        if (value === undefined)
            throw new Error(`The start command has a missing value for ${name.trim()}: add ${name.trim()}=<value>`);
        state.savedValues[name.trim()] = [value];
    }
}

function storeWalkWorktree(walkName: string, state: WalkState): void {
    const made = createWalkWorktree(state.savedValues.repoFolder[0], walkName, process.env.CLAUDE_HOOKS_WALK_WORKTREE);
    if (made === undefined)
        return;
    state.savedValues.repoFolder = [made.worktreePath];
    state.savedValues.worktreePath = [made.worktreePath];
    state.savedValues.sourceRepo = [made.sourceRepo];
    state.savedValues.sourceBranch = [made.sourceBranch];
}

function validateWalkNameIsFree(runPath: string, walkName: string): void {
    if (!existsSync(runPath))
        return;
    if (!readRunFile(runPath)[0].isEnded)
        throw new Error(`The walk ${walkName} has not ended: use the next command, or start with another name`);
}

function createStartState(diagramPath: string, walkName: string, valueArguments: string[]): WalkState {
    const diagram = parseDiagram(readFileSync(diagramPath, "utf8"));
    const state: WalkState = { ...createWalkState(diagramPath, diagram.enterId), sessionId: readSessionId(), isEnded: false };
    storeNeedsValues(diagram.blocks[diagram.enterId].notes[Keyword.Needs] ?? "", valueArguments, state);
    if (state.savedValues.repoFolder !== undefined)
        storeWalkWorktree(walkName, state);
    return state;
}

function executeStartCommand(commandArguments: string[]): void {
    const [diagramArgument, walkName, ...valueArguments] = commandArguments;
    const diagramPath = resolve(diagramArgument);
    const runPath = computeRunPath(walkName);
    validateWalkNameIsFree(runPath, walkName);
    validateDiagramPaths([diagramPath]);
    const runFile = [createStartState(diagramPath, walkName, valueArguments)];
    const stop = executeRunFileToStop(runFile);
    saveRunFile(runPath, runFile, stop);
    printStop(stop, walkName);
}

function parseValuesArgument(valuesText: string): Record<string, unknown> {
    const values = JSON.parse(valuesText);
    const isObject = typeof values === "object" && values !== null && !Array.isArray(values);
    if (!isObject)
        throw new Error("The values= argument must be one JSON object");
    return values;
}

function parseNextArguments(nextArguments: string[]): { choice?: string; agentInput: AgentInput } {
    const agentInput: AgentInput = {};
    let choice: string | undefined = undefined;
    for (const nextArgument of nextArguments) {
        if (nextArgument.startsWith("reason="))
            agentInput.reason = nextArgument.slice("reason=".length);
        else if (nextArgument.startsWith("values="))
            agentInput.values = parseValuesArgument(nextArgument.slice("values=".length));
        else if (choice === undefined)
            choice = nextArgument;
        else
            throw new Error(`The next command has an extra argument: ${nextArgument}`);
    }
    return { choice, agentInput };
}

function executeNextCommand(commandArguments: string[]): void {
    const [walkName, finishedBlockId, ...nextArguments] = commandArguments;
    const runPath = computeRunPath(walkName);
    const runFile = readRunFile(runPath);
    validateRunFile(runFile);
    runFile[0].sessionId = readSessionId();
    const { choice, agentInput } = parseNextArguments(nextArguments);
    const stop = executeRunFileNextStep(runFile, finishedBlockId, choice, agentInput);
    saveRunFile(runPath, runFile, stop);
    printStop(stop, walkName);
}

// Prints the current stop again. It writes no run file and runs no Command block.
function executeShowCommand(commandArguments: string[]): void {
    const [walkName] = commandArguments;
    const runFile = readRunFile(computeRunPath(walkName));
    validateRunFile(runFile);
    printStop(executeRunFileToStop(runFile), walkName);
}

function main(): void {
    const [commandName, ...commandArguments] = process.argv.slice(2);
    // start names the diagram before the walk
    const walkName = commandArguments[commandName === "start" ? 1 : 0];
    if (walkName !== undefined)
        initWalkerLog(findProjectRoot(process.cwd()), walkName, process.argv.slice(2));
    if (commandName === "start")
        return executeStartCommand(commandArguments);
    if (commandName === "next")
        return executeNextCommand(commandArguments);
    if (commandName === "show")
        return executeShowCommand(commandArguments);
    throw new Error(`Unknown command ${commandName}. Use start, next or show.`);
}

if (import.meta.main)
    main();
