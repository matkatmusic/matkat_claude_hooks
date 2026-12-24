#!/usr/bin/env bun
// Usage: bun applyNamePicks.ts <repoFolder> <functionNamePicks> <fileNamePicks>. A refused pick is listed.
import { existsSync } from "node:fs";
// import { join, resolve } from "node:path";
import { dirname, join, resolve } from "node:path";
import { isPythonFile } from "../debt-ratchet/debtPython.ts";
import { DefinitionLanguage, listDefinitionsOfName } from "../debt-ratchet/debtSameFunctionName.ts";
import { listTwinExceptions } from "../debt-ratchet/debtTwinExceptions.ts";
import { readTextIfPresent } from "../skills/clear-debt-ratchet/listedFiles.ts";
import { applyFileNamePicksOneByOne, type FileNamePick } from "../skills/clear-debt-ratchet/applyFileNamePicks.ts";
import { applyFunctionNamePicks, readPicksFromText, validatePick, type FunctionNamePick, type FunctionNamePicksResult, type RefusedFunctionNamePick } from "../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";
import { readGitLines } from "../skills/clear-debt-ratchet/repoFiles.ts";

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

// A line can then mean the other function, so a person reads it.
export function isOldNameStillDefined(repoFolder: string, pick: Pick<FunctionNamePick, "path" | "oldName">): boolean {
    const filePath = resolve(repoFolder, pick.path);
    const [fileRoot] = readGitLines(dirname(filePath), ["rev-parse", "--show-toplevel"]);
    const language = isPythonFile(filePath) ? DefinitionLanguage.Python : DefinitionLanguage.TypeScript;
    // return listDefinitionsOfName(fileRoot, pick.oldName, language).length > 0;
    const isListed = listDefinitionsOfName(fileRoot, pick.oldName, language).length > 0;
    if (isListed)
        return true;
    return isExceptedName(fileRoot, pick.oldName, language);
}

// The definition list leaves out excepted twins, but a line can still mean one of them.
function isExceptedName(repoRoot: string, name: string, language: DefinitionLanguage): boolean {
    for (const exception of listTwinExceptions(repoRoot)) {
        const isSameLanguage = isPythonFile(exception.file) === (language === DefinitionLanguage.Python);
        const isCandidate = exception.name === name && isSameLanguage;
        if (!isCandidate)
            continue;
        const stillHoldsName = readTextIfPresent(join(repoRoot, exception.file))?.includes(name);
        if (stillHoldsName)
            return true;
    }
    return false;
}

// A helper repairs a line with both names. Each other line is a note.
function formatLeftoverLine(repoRoot: string, pick: FunctionNamePick, leftoverLine: string, hasTwin: boolean): string {
    const text = leftoverLine.replace(/^leftover: /, "");
    const place = text.match(/^(.+?):(\d+): (.*)$/);
    const isNote = place === null || place[3].startsWith(`${pick.oldName} has a decorator.`);
    if (isNote) {
        const [notePath] = text.split(/:| /);
        return `${join(repoRoot, notePath)}: ${text}`;
    }
    const [, path, lineNumber, lineText] = place;
    // without the words "The old name" at the start, the line goes to needsAttention
    if (hasTwin)
        return `${join(repoRoot, path)}: Another function still has the old name \`${pick.oldName}\` (new: \`${pick.newName}\`). Line ${lineNumber}: ${lineText}`;
    return `${join(repoRoot, path)}: The old name \`${pick.oldName}\` is now \`${pick.newName}\`. Line ${lineNumber}: ${lineText}`;
}

// One pick at a time, so each leftover line has the names of its own pick.
function applyFunctionPicksOneByOne(repoFolder: string, picks: FunctionNamePick[]): FunctionNamePicksResult & { namedLeftoverLines: string[] } {
    const result = { changedFiles: 0, leftoverLines: [] as string[], refused: [] as RefusedFunctionNamePick[], namedLeftoverLines: [] as string[] };
    if (picks.length === 0)
        return result;
    const [repoRoot] = readGitLines(repoFolder, ["rev-parse", "--show-toplevel"]);
    for (const pick of picks) {
        const pickResult = applyFunctionNamePicks(repoFolder, [pick]);
        result.changedFiles += pickResult.changedFiles;
        result.leftoverLines.push(...pickResult.leftoverLines);
        result.refused.push(...pickResult.refused);
        result.namedLeftoverLines.push(...formatLeftoverLines(repoFolder, repoRoot, pick, pickResult.leftoverLines));
    }
    return result;
}

function formatLeftoverLines(repoFolder: string, repoRoot: string, pick: FunctionNamePick, leftoverLines: string[]): string[] {
    const hasTwin = leftoverLines.length > 0 && isOldNameStillDefined(repoFolder, pick);
    const namedLines: string[] = [];
    for (const line of leftoverLines)
        namedLines.push(formatLeftoverLine(repoRoot, pick, line, hasTwin));
    return namedLines;
}

export function applyNamePicks(repoFolder: string, functionPicksText: string, filePicksText: string): Record<string, unknown> {
    // const functionPicks = readFunctionPicks(functionPicksText);
    // const { existingPicks, refusedPicks } = filterMissingFunctionPicks(repoFolder, functionPicks);
    const { existingPicks, refusedPicks } = filterMissingFunctionPicks(repoFolder, readFunctionPicks(functionPicksText));
    const filePicks = readFilePicks(filePicksText);
    // const functionResult = applyFunctionNamePicks(repoFolder, existingPicks);
    const functionResult = applyFunctionPicksOneByOne(repoFolder, existingPicks);
    const fileResult = applyFileNamePicksOneByOne(repoFolder, filePicks);
    return {
        functionChangedFiles: functionResult.changedFiles,
        renamedFiles: fileResult.renamedFiles,
        leftoverLines: [...functionResult.leftoverLines, ...fileResult.leftoverLines],
        functionLeftoverLines: functionResult.namedLeftoverLines,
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
