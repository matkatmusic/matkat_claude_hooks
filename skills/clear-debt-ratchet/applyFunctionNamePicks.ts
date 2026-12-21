#!/usr/bin/env bun
// Applies picked function names. Usage: bun applyFunctionNamePicks.ts <repo folder> '[{"path":"<file>","oldName":"<name>","newName":"<name>"}]'
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";
import { renameExportedFunction } from "./renameExportedFunction.ts";
import { readGitLines } from "./repoFiles.ts";

export interface FunctionNamePick {
    path: string;
    oldName: string;
    newName: string;
}

export interface RefusedFunctionNamePick extends FunctionNamePick {
    refusal: string;
}

export interface FunctionNamePicksResult {
    changedFiles: number;
    leftoverLines: string[];
    refused: RefusedFunctionNamePick[];
}

// The walker gives an empty argument for an empty list, a JSON list for one text, and one line for each text of a list of texts.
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
    return pick as FunctionNamePick;
}

// A pick for a path that does not exist throws: the walker command lists it as refused before it calls this.
export function applyFunctionNamePicks(repoFolder: string, picks: FunctionNamePick[]): FunctionNamePicksResult {
    // const repoRoot = readGitLines(process.cwd(), ["rev-parse", "--show-toplevel"])[0];
    const repoRoot = readGitLines(repoFolder, ["rev-parse", "--show-toplevel"])[0];
    let changedFiles = 0;
    const leftoverLines: string[] = [];
    const refused: RefusedFunctionNamePick[] = [];
    for (const pick of picks) {
        // for (const keyName of ["path", "oldName", "newName"] as const) {
        //     const isMissing = typeof pick[keyName] !== "string";
        //     if (isMissing)
        //         throw new Error(`A pick needs the key ${keyName}: ${JSON.stringify(pick)}`);
        // }
        const filePath = realpathSync.native(resolve(repoFolder, pick.path));
        try {
            const report = renameExportedFunction(repoRoot, filePath, pick.oldName, pick.newName);
            changedFiles += report.changedFiles;
            leftoverLines.push(...report.leftoverLines);
        } catch (error) {
            const isRefusal = error instanceof RefusedRenameError;
            if (!isRefusal)
                throw error;
            refused.push({ ...pick, refusal: error.message });
        }
    }
    return { changedFiles, leftoverLines, refused };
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
