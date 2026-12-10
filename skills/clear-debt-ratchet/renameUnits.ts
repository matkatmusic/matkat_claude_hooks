// A unit is a listed file and its test files. Units with one new name form a group.
import { existsSync } from "node:fs";
import { addRename, listFilesToRename } from "./renameList.ts";

export interface RenameUnit {
    listedPath: string;
    renames: Map<string, string>;
}

function findOwnerPath(listedPath: string, filesByListedPath: Map<string, string[]>): string | undefined {
    for (const [otherPath, files] of filesByListedPath) {
        const isOtherPath = otherPath !== listedPath;
        if (isOtherPath) {
            const isTestFileOfOther = files.includes(listedPath);
            if (isTestFileOfOther)
                return otherPath;
        }
    }
    return undefined;
}

// A listed test file belongs to its listed source file, so the pair is one unit.
function findRootPath(listedPath: string, filesByListedPath: Map<string, string[]>): string {
    let rootPath = listedPath;
    let ownerPath = findOwnerPath(rootPath, filesByListedPath);
    while (ownerPath !== undefined) {
        rootPath = ownerPath;
        ownerPath = findOwnerPath(rootPath, filesByListedPath);
    }
    return rootPath;
}

function listFilesByListedPath(listedPaths: string[], repoRoots: Map<string, string>): Map<string, string[]> {
    const filesByListedPath = new Map<string, string[]>();
    for (const listedPath of listedPaths) {
        const listedExists = existsSync(listedPath);
        if (!listedExists)
            throw new Error(`The debt log names a file that does not exist: ${listedPath}. Run debtRatchetReport.ts again.`);
        filesByListedPath.set(listedPath, listFilesToRename(listedPath, repoRoots));
    }
    return filesByListedPath;
}

function findOrCreateUnit(unitsByRootPath: Map<string, RenameUnit>, rootPath: string): RenameUnit {
    const knownUnit = unitsByRootPath.get(rootPath);
    if (knownUnit !== undefined)
        return knownUnit;
    const newUnit: RenameUnit = { listedPath: rootPath, renames: new Map<string, string>() };
    unitsByRootPath.set(rootPath, newUnit);
    return newUnit;
}

export function listRenameUnits(listedPaths: string[], repoRoots: Map<string, string> = new Map()): RenameUnit[] {
    const filesByListedPath = listFilesByListedPath(listedPaths, repoRoots);
    const unitsByRootPath = new Map<string, RenameUnit>();
    for (const [listedPath, files] of filesByListedPath) {
        const unit = findOrCreateUnit(unitsByRootPath, findRootPath(listedPath, filesByListedPath));
        for (const oldPath of files)
            addRename(unit.renames, oldPath);
    }
    return [...unitsByRootPath.values()];
}
