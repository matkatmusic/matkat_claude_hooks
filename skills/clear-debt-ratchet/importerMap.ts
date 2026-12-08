// Tells which files import a given file.
import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";
import { listImportTargets } from "./importText.ts";

function findImportedPath(importerPath: string, specifier: string): string | undefined {
    const isRelative = specifier.startsWith(".");
    if (!isRelative)
        return undefined;
    for (const candidate of listImportTargets(importerPath, specifier)) {
        const isOnDisk = existsSync(candidate);
        if (isOnDisk)
            return candidate;
    }
    return undefined;
}

function addImporter(importerMap: Map<string, Set<string>>, importedPath: string, importerPath: string): void {
    const importers = importerMap.get(importedPath) ?? new Set<string>();
    importers.add(importerPath);
    importerMap.set(importedPath, importers);
}

function addImportsOfFile(importerMap: Map<string, Set<string>>, importerPath: string): void {
    const text = readFileSync(importerPath, "utf8");
    for (const reference of ts.preProcessFile(text).importedFiles) {
        const importedPath = findImportedPath(importerPath, reference.fileName);
        if (importedPath !== undefined)
            addImporter(importerMap, importedPath, importerPath);
    }
}

// ponytail: direct importers only. A file that reaches the value through a re-export file is not in the set; checkLap finds the break.
export function buildImporterMap(filePaths: string[]): Map<string, Set<string>> {
    const importerMap = new Map<string, Set<string>>();
    for (const filePath of filePaths) {
        const isTsFile = filePath.endsWith(".ts");
        if (isTsFile)
            addImportsOfFile(importerMap, filePath);
    }
    return importerMap;
}
