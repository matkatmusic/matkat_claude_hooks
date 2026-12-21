#!/usr/bin/env bun
// Applies picked file names. Usage: bun applyFileNamePicks.ts '[{"path":"<file>","newStem":"<name>"}]'
import { existsSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { listRenamedPythonStems } from "./pythonImports.ts";
import { applyRenames } from "./renameDebtFiles.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";
// import { getCamelCaseFileName, listFilesToRename } from "./renameList.ts";
import { getRuleFileName, listFilesToRename } from "./renameList.ts";

export interface FileNamePick {
    path: string;
    newStem: string;
}

export interface RefusedFileNamePick extends FileNamePick {
    refusal: string;
}

export interface FileNamePicksResult {
    renamedFiles: number;
    leftoverLines: string[];
    oldPythonStems: string[];
    refused: RefusedFileNamePick[];
}

function readRuleFileName(pick: FileNamePick, fileName: string): string {
    try {
        return getRuleFileName(fileName);
    } catch {
        throw new RefusedRenameError(`${pick.newStem} does not follow the file naming rule, and no stem follows from it. It was picked for ${pick.path}.`);
    }
}

function validateNewStem(pick: FileNamePick): void {
    // const fileName = `${pick.newStem}.ts`;
    // const isGoodStem = getCamelCaseFileName(fileName) === fileName;
    const isPythonPick = isPythonFile(pick.path);
    if (isPythonPick) {
        const hasTestPrefix = pick.newStem.startsWith("test_");
        if (hasTestPrefix)
            throw new RefusedRenameError(`Pick ${pick.newStem} without "test_": the program adds it. It was picked for ${pick.path}.`);
    }
    // const fileName = `${pick.newStem}${extname(pick.path)}`;
    // const isGoodStem = getRuleFileName(fileName) === fileName;
    // if (!isGoodStem)
    //     throw new Error(`${pick.newStem} does not follow the file naming rule. It was picked for ${pick.path}.`);
    const extension = extname(pick.path);
    const fileName = `${pick.newStem}${extension}`;
    const ruleFileName = readRuleFileName(pick, fileName);
    const isGoodStem = ruleFileName === fileName;
    if (!isGoodStem) {
        const exampleStem = ruleFileName.slice(0, ruleFileName.length - extension.length);
        throw new RefusedRenameError(`${pick.newStem} does not follow the file naming rule. Use a stem like this: ${pick.newStem} -> ${exampleStem}. It was picked for ${pick.path}.`);
    }
    // const isPythonPick = isPythonFile(pick.path);
    // if (isPythonPick) {
    //     const hasTestPrefix = pick.newStem.startsWith("test_");
    //     if (hasTestPrefix)
    //         throw new Error(`Pick ${pick.newStem} without "test_": the program adds it. It was picked for ${pick.path}.`);
    // }
}

function formatPickedFileName(oldFileName: string, newStem: string): string {
    const isPythonName = isPythonFile(oldFileName);
    if (!isPythonName)
        return newStem + oldFileName.slice(oldFileName.indexOf("."));
    const isTestName = oldFileName.startsWith("test_");
    if (isTestName)
        return `test_${newStem}.py`;
    return `${newStem}.py`;
}

function validatePickedFile(pick: FileNamePick, pickedPaths: Set<string>): void {
    const pathExists = existsSync(pick.path);
    if (!pathExists)
        // throw new Error(`The file ${pick.path} does not exist.`);
        throw new RefusedRenameError(`The file ${pick.path} does not exist.`);
    const isPickedTwice = pickedPaths.has(pick.path);
    if (isPickedTwice)
        throw new Error(`The file ${pick.path} has two picked names.`);
    pickedPaths.add(pick.path);
}

// A test file keeps its name after the first dot and follows its source file.
function listPickRenames(picks: FileNamePick[]): Map<string, string> {
    const renames = new Map<string, string>();
    const repoRoots = new Map<string, string>();
    const pickedPaths = new Set<string>();
    for (const pick of picks) {
        validatePickedFile(pick, pickedPaths);
        validateNewStem(pick);
        for (const oldPath of listFilesToRename(pick.path, repoRoots)) {
            const oldFileName = basename(oldPath);
            // const newFileName = pick.newStem + oldFileName.slice(oldFileName.indexOf("."));
            const newFileName = formatPickedFileName(oldFileName, pick.newStem);
            renames.set(oldPath, `${dirname(oldPath)}/${newFileName}`);
        }
    }
    return renames;
}

// Applies each pick alone, so a refused pick does not stop the next pick. A relative path is read against the repo folder.
export function applyFileNamePicksOneByOne(repoFolder: string, picks: FileNamePick[]): FileNamePicksResult {
    const { repoRoot } = readDebtPaths(repoFolder);
    const result: FileNamePicksResult = { renamedFiles: 0, leftoverLines: [], oldPythonStems: [], refused: [] };
    for (const pick of picks) {
        const resolvedPick = { ...pick, path: resolve(repoFolder, pick.path) };
        try {
            const renames = listPickRenames([resolvedPick]);
            const changes = applyRenames(repoRoot, renames);
            result.renamedFiles += renames.size;
            result.leftoverLines.push(...changes.leftovers);
            result.oldPythonStems.push(...(listRenamedPythonStems(renames) ?? []));
        } catch (error) {
            const isRefusal = error instanceof RefusedRenameError;
            if (!isRefusal)
                throw error;
            result.refused.push({ ...pick, refusal: error.message });
        }
    }
    return result;
}

function main(): void {
    try {
        const { repoRoot } = readDebtPaths(process.cwd());
        const picks: FileNamePick[] = JSON.parse(process.argv[2]);
        // const changes = applyRenames(repoRoot, listPickRenames(picks));
        const renames = listPickRenames(picks);
        const changes = applyRenames(repoRoot, renames);
        // console.log(JSON.stringify({ leftForYou: changes.leftovers }));
        // console.log(JSON.stringify({ leftoverLines: changes.leftovers }));
        console.log(JSON.stringify({ leftoverLines: changes.leftovers, oldPythonStems: listRenamedPythonStems(renames) }));
    } catch (error) {
        const isRefusal = error instanceof RefusedRenameError;
        if (!isRefusal)
            throw error;
        console.error(error.message);
        process.exitCode = 1;
    }
}

if (import.meta.main)
    main();
