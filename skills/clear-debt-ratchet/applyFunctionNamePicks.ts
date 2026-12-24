#!/usr/bin/env bun
// Applies picked function names. Usage: bun applyFunctionNamePicks.ts <repo folder> '[{"path":"<file>","oldName":"<name>","newName":"<name>","line":<line>}]'
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";
import { renameExportedFunction } from "./renameExportedFunction.ts";
import { readGitLines } from "./repoFiles.ts";

export interface FunctionNamePick {
    path: string;
    oldName: string;
    newName: string;
    // the line of the definition; a pick without it is refused
    line?: number;
}

export interface RefusedFunctionNamePick extends FunctionNamePick {
    refusal: string;
}

export interface FunctionNamePicksResult {
    changedFiles: number;
    leftoverLines: string[];
    refused: RefusedFunctionNamePick[];
}

// Reads an empty text, a JSON list, or one JSON pick on each line.
export function readPicksFromText(picksText: string): unknown[] {
    const trimmedText = picksText.trim();
    if (trimmedText === "")
        return [];
    if (trimmedText.startsWith("["))
        return JSON.parse(trimmedText);
    const picks: unknown[] = [];
    for (const line of trimmedText.split("\n")) {
        if (line.trim() !== "")
            picks.push(JSON.parse(line));
    }
    return picks;
}

function validatePickLine(pickRecord: Record<string, unknown>): void {
    // a pick with no line goes to the refused list, so it does not stop the other picks
    const isLineGiven = pickRecord.line !== undefined;
    if (!isLineGiven)
        return;
    if (!Number.isInteger(pickRecord.line))
        throw new Error(`The pick key line must be a number: ${JSON.stringify(pickRecord)}`);
}

export function validatePick(pick: unknown): FunctionNamePick {
    const isPickObject = typeof pick === "object" && pick !== null && !Array.isArray(pick);
    if (!isPickObject)
        throw new Error(`A pick must be an object with the keys path, oldName and newName: ${JSON.stringify(pick)}`);
    const pickRecord = pick as Record<string, unknown>;
    for (const keyName of ["path", "oldName", "newName"]) {
        const isMissing = typeof pickRecord[keyName] !== "string";
        if (isMissing)
            throw new Error(`A pick needs the key ${keyName}: ${JSON.stringify(pick)}`);
    }
    validatePickLine(pickRecord);
    return pick as FunctionNamePick;
}

// A path that does not exist throws: the caller refuses it first.
export function applyFunctionNamePicks(repoFolder: string, picks: FunctionNamePick[]): FunctionNamePicksResult {
    // const repoRoot = readGitLines(process.cwd(), ["rev-parse", "--show-toplevel"])[0];
    const repoRoot = readGitLines(repoFolder, ["rev-parse", "--show-toplevel"])[0];
    const result: FunctionNamePicksResult = { changedFiles: 0, leftoverLines: [], refused: [] };
    for (const pick of picks) {
        // for (const keyName of ["path", "oldName", "newName"] as const) {
        //     const isMissing = typeof pick[keyName] !== "string";
        //     if (isMissing)
        //         throw new Error(`A pick needs the key ${keyName}: ${JSON.stringify(pick)}`);
        // }
        const filePath = realpathSync.native(resolve(repoFolder, pick.path));
        applyOnePick(repoRoot, filePath, pick, result);
    }
    return result;
}

function addRefusalForMissingLine(pick: FunctionNamePick, result: FunctionNamePicksResult): void {
    result.refused.push({ ...pick, refusal: `give the line of ${pick.oldName} in ${pick.path}` });
}

function applyOnePick(repoRoot: string, filePath: string, pick: FunctionNamePick, result: FunctionNamePicksResult): void {
    if (pick.line === undefined)
        addRefusalForMissingLine(pick, result);
    else
        renamePickedFunction(repoRoot, filePath, pick, result);
}

function renamePickedFunction(repoRoot: string, filePath: string, pick: FunctionNamePick, result: FunctionNamePicksResult): void {
    try {
        const report = renameExportedFunction(repoRoot, filePath, pick.oldName, pick.newName, pick.line);
        result.changedFiles += report.changedFiles;
        result.leftoverLines.push(...report.leftoverLines);
    }
    catch (error) {
        const isRefusal = error instanceof RefusedRenameError;
        if (!isRefusal)
            throw error;
        result.refused.push({ ...pick, refusal: error.message });
    }
}

function main(): void {
    const [repoFolder, picksText] = process.argv.slice(2);
    if (repoFolder === undefined)
        throw new Error("The first argument must be the repo folder.");
    if (picksText === undefined)
        throw new Error("The second argument must be the JSON list of picks.");
    // const picks: FunctionNamePick[] = JSON.parse(picksText);
    const picks: FunctionNamePick[] = [];
    for (const pick of readPicksFromText(picksText))
        picks.push(validatePick(pick));
    console.log(JSON.stringify(applyFunctionNamePicks(repoFolder, picks)));
}

if (import.meta.main)
    main();
