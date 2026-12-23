#!/usr/bin/env bun
// Usage: bun applyNamePicks.ts <repoFolder> <functionNamePicks> <fileNamePicks>. Applies the function picks first, then the file picks. Each pick list is a JSON list text, one JSON pick on each line, or an empty text. Prints one JSON line. A pick that the program refuses is listed, not thrown.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { applyFileNamePicksOneByOne, type FileNamePick } from "../skills/clear-debt-ratchet/applyFileNamePicks.ts";
import { applyFunctionNamePicks, readPicksFromText, validatePick, type FunctionNamePick, type RefusedFunctionNamePick } from "../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";

function validateFilePick(pick: unknown): FileNamePick {
    const isNotObject = typeof pick !== "object" || pick === null;
    if (isNotObject)
        throw new Error(`A pick must be an object with the keys path and newStem: ${JSON.stringify(pick)}`);
    const pickRecord = pick as Record<string, unknown>;
    for (const keyName of ["path", "newStem"]) {
        const isMissing = typeof pickRecord[keyName] !== "string";
        if (isMissing)
            throw new Error(`A pick needs the key ${keyName}: ${JSON.stringify(pick)}`);
    }
    return pick as FileNamePick;
}

export function readFunctionPicks(picksText: string): FunctionNamePick[] {
    const picks: FunctionNamePick[] = [];
    for (const pick of readPicksFromText(picksText))
        picks.push(validatePick(pick));
    return picks;
}

export function readFilePicks(picksText: string): FileNamePick[] {
    const picks: FileNamePick[] = [];
    for (const pick of readPicksFromText(picksText))
        picks.push(validateFilePick(pick));
    return picks;
}

// applyFunctionNamePicks throws for a path that does not exist, so these picks are listed here.
function filterMissingFunctionPicks(repoFolder: string, picks: FunctionNamePick[]): { existingPicks: FunctionNamePick[]; refusedPicks: RefusedFunctionNamePick[] } {
    const existingPicks: FunctionNamePick[] = [];
    const refusedPicks: RefusedFunctionNamePick[] = [];
    for (const pick of picks) {
        const pathExists = existsSync(resolve(repoFolder, pick.path));
        if (pathExists)
            existingPicks.push(pick);
        else
            refusedPicks.push({ ...pick, refusal: `The file ${pick.path} does not exist.` });
    }
    return { existingPicks, refusedPicks };
}

export function applyNamePicks(repoFolder: string, functionPicksText: string, filePicksText: string): Record<string, unknown> {
    const functionPicks = readFunctionPicks(functionPicksText);
    const filePicks = readFilePicks(filePicksText);
    const { existingPicks, refusedPicks } = filterMissingFunctionPicks(repoFolder, functionPicks);
    const functionResult = applyFunctionNamePicks(repoFolder, existingPicks);
    const fileResult = applyFileNamePicksOneByOne(repoFolder, filePicks);
    return {
        functionChangedFiles: functionResult.changedFiles,
        renamedFiles: fileResult.renamedFiles,
        leftoverLines: [...functionResult.leftoverLines, ...fileResult.leftoverLines],
        oldPythonStems: fileResult.oldPythonStems,
        refusedFunctionPicks: [...refusedPicks, ...functionResult.refused],
        refusedFileNamePicks: fileResult.refused,
    };
}

function main(): void {
    const [repoFolder, functionPicksText, filePicksText] = process.argv.slice(2);
    const usageText = "Usage: bun applyNamePicks.ts <repoFolder> <functionNamePicks> <fileNamePicks>";
    const isArgumentMissing = repoFolder === undefined || functionPicksText === undefined;
    if (isArgumentMissing)
        throw new Error(usageText);
    if (filePicksText === undefined)
        throw new Error(usageText);
    console.log(JSON.stringify(applyNamePicks(repoFolder, functionPicksText, filePicksText)));
}

if (import.meta.main)
    main();
