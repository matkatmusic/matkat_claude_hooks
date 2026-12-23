#!/usr/bin/env bun
// Usage: bun validateProposedName.ts <repo folder> <file> <old name> <new name> [byHand]. Prints "ok" or why the rename refuses. Changes no file.
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";
import { validateNameShape, validateRename } from "./renameExportedFunction.ts";
import { readGitLines } from "./repoFiles.ts";

function validateProposedName(repoFolder: string, fileArgument: string, oldName: string, newName: string, renameWay: string | undefined): void {
    const filePath = realpathSync.native(resolve(repoFolder, fileArgument));
    // The program renames no function inside a function, so only the shape of its name can be checked.
    if (renameWay === "byHand") {
        validateNameShape(filePath, newName);
        return;
    }
    const repoRoot = readGitLines(repoFolder, ["rev-parse", "--show-toplevel"])[0];
    validateRename(repoRoot, filePath, oldName, newName);
}

function main(): void {
    const [repoFolder, fileArgument, oldName, newName, renameWay] = process.argv.slice(2);
    if (newName === undefined)
        throw new Error("Usage: bun validateProposedName.ts <repo folder> <file> <old name> <new name> [byHand]");
    try {
        validateProposedName(repoFolder, fileArgument, oldName, newName, renameWay);
        console.log("ok");
    } catch (error) {
        const isRefusal = error instanceof RefusedRenameError;
        if (!isRefusal)
            throw error;
        console.log(error.message);
    }
}

if (import.meta.main)
    main();
