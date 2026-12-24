#!/usr/bin/env bun
// Usage: bun validateProposedName.ts <repo folder> <file> <old> <new> <line>
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";
// import { validateNameShape, validateRename } from "./renameExportedFunction.ts";
import { validateRename } from "./renameExportedFunction.ts";
import { readGitLines } from "./repoFiles.ts";

function validateProposedName(repoFolder: string, fileArgument: string, oldName: string, newName: string, lineText: string): void {
    const filePath = realpathSync.native(resolve(repoFolder, fileArgument));
    // // The program renames no function inside a function, so only the shape of its name can be checked.
    // if (renameWay === "byHand") {
    //     validateNameShape(filePath, newName);
    //     return;
    // }
    const repoRoot = readGitLines(repoFolder, ["rev-parse", "--show-toplevel"])[0];
    const line = Number(lineText);
    if (!Number.isInteger(line))
        throw new Error(`The line must be a number: ${lineText}`);
    validateRename(repoRoot, filePath, oldName, newName, line);
}

function main(): void {
    const [repoFolder, fileArgument, oldName, newName, lineText] = process.argv.slice(2);
    if (newName === undefined)
        throw new Error("Usage: bun validateProposedName.ts <repo folder> <file> <old name> <new name> <line>");
    if (lineText === undefined) {
        console.log(`give the line of ${oldName} in ${fileArgument}`);
        return;
    }
    printCheckResult(repoFolder, fileArgument, oldName, newName, lineText);
}

function printCheckResult(repoFolder: string, fileArgument: string, oldName: string, newName: string, lineText: string): void {
    try {
        validateProposedName(repoFolder, fileArgument, oldName, newName, lineText);
        console.log("ok");
    }
    catch (error) {
        const isRefusal = error instanceof RefusedRenameError;
        if (!isRefusal)
            throw error;
        console.log(error.message);
    }
}

if (import.meta.main)
    main();
