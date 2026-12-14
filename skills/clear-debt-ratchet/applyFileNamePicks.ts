#!/usr/bin/env bun
// Applies picked file names. Usage: bun applyFileNamePicks.ts '[{"path":"<file>","newStem":"<name>"}]'
import { existsSync } from "node:fs";
import { basename, dirname, extname } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { listRenamedPythonStems } from "./pythonImports.ts";
import { applyRenames } from "./renameDebtFiles.ts";
// import { getCamelCaseFileName, listFilesToRename } from "./renameList.ts";
import { getRuleFileName, listFilesToRename } from "./renameList.ts";

interface FileNamePick {
    path: string;
    newStem: string;
}

function validateNewStem(pick: FileNamePick): void {
    // const fileName = `${pick.newStem}.ts`;
    // const isGoodStem = getCamelCaseFileName(fileName) === fileName;
    const fileName = `${pick.newStem}${extname(pick.path)}`;
    const isGoodStem = getRuleFileName(fileName) === fileName;
    if (!isGoodStem)
        throw new Error(`${pick.newStem} does not follow the file naming rule. It was picked for ${pick.path}.`);
    const isPythonPick = isPythonFile(pick.path);
    if (isPythonPick) {
        const hasTestPrefix = pick.newStem.startsWith("test_");
        if (hasTestPrefix)
            throw new Error(`Pick ${pick.newStem} without "test_": the program adds it. It was picked for ${pick.path}.`);
    }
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
        throw new Error(`The file ${pick.path} does not exist.`);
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

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    const picks: FileNamePick[] = JSON.parse(process.argv[2]);
    // const changes = applyRenames(repoRoot, listPickRenames(picks));
    const renames = listPickRenames(picks);
    const changes = applyRenames(repoRoot, renames);
    // console.log(JSON.stringify({ leftForYou: changes.leftovers }));
    // console.log(JSON.stringify({ leftoverLines: changes.leftovers }));
    console.log(JSON.stringify({ leftoverLines: changes.leftovers, oldPythonStems: listRenamedPythonStems(renames) }));
}

if (import.meta.main)
    main();
