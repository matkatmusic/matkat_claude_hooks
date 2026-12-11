// test-helpers
import type { RenameUnit } from "./renameUnits.ts";

export function listPaths(repo: string, ...names: string[]): string[] {
    const paths: string[] = [];
    for (const name of names)
        paths.push(`${repo}/${name}`);
    return paths;
}

export function createUnit(listedPath: string, oldPath: string, newPath: string): RenameUnit {
    return { listedPath, renames: new Map([[oldPath, newPath]]) };
}
