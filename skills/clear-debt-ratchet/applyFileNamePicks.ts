#!/usr/bin/env bun
// Applies the file names that agents picked for groups of files with one shared new name. Usage: bun applyFileNamePicks.ts '[{"path":"<listed file>","newStem":"<name before the first dot>"}]'
import { existsSync } from "node:fs";
import { basename, dirname } from "node:path";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { applyRenames } from "./renameDebtFiles.ts";
import { getCamelCaseFileName, listFilesToRename } from "./renameList.ts";

interface FileNamePick {
    path: string;
    newStem: string;
}

function validateNewStem(pick: FileNamePick): void {
    const fileName = `${pick.newStem}.ts`;
    const isGoodStem = getCamelCaseFileName(fileName) === fileName;
    if (!isGoodStem)
        throw new Error(`${pick.newStem} does not follow the file naming rule. It was picked for ${pick.path}.`);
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

// A test file keeps the part of its name after the first dot and follows the name of its source file.
function listPickRenames(picks: FileNamePick[]): Map<string, string> {
    const renames = new Map<string, string>();
    const repoRoots = new Map<string, string>();
    const pickedPaths = new Set<string>();
    for (const pick of picks) {
        validatePickedFile(pick, pickedPaths);
        validateNewStem(pick);
        for (const oldPath of listFilesToRename(pick.path, repoRoots)) {
            const oldFileName = basename(oldPath);
            const newFileName = pick.newStem + oldFileName.slice(oldFileName.indexOf("."));
            renames.set(oldPath, `${dirname(oldPath)}/${newFileName}`);
        }
    }
    return renames;
}

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    const picks: FileNamePick[] = JSON.parse(process.argv[2]);
    const changes = applyRenames(repoRoot, listPickRenames(picks));
    console.log(JSON.stringify({ leftForYou: changes.leftovers }));
}

if (import.meta.main)
    main();
