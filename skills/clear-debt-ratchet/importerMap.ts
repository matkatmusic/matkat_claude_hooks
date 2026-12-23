// Tells which files import a given file.
// import { existsSync, readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import ts from "typescript";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listImportTargets } from "./importText.ts";
import { readTextIfPresent } from "./listedFiles.ts";
import { readPythonFacts } from "./pythonFacts.ts";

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
    // const text = readFileSync(importerPath, "utf8");
    const text = readTextIfPresent(importerPath);
    if (text === undefined)
        return;
    for (const reference of ts.preProcessFile(text).importedFiles) {
        const importedPath = findImportedPath(importerPath, reference.fileName);
        if (importedPath !== undefined)
            addImporter(importerMap, importedPath, importerPath);
    }
}

// One call for all the files, so Python starts once.
function addPythonImports(importerMap: Map<string, Set<string>>, pythonPaths: string[]): void {
    if (pythonPaths.length === 0)
        return;
    for (const [importerPath, facts] of Object.entries(readPythonFacts(pythonPaths))) {
        // for (const importedPath of facts.importedFiles)
        //     addImporter(importerMap, importedPath, importerPath);
        for (const importedPath of facts.importedFiles) {
            // "from . import x" in __init__.py also gives __init__.py itself.
            const isOwnFile = importedPath === importerPath;
            if (!isOwnFile)
                addImporter(importerMap, importedPath, importerPath);
        }
    }
}

// ponytail: direct importers only. A file that reaches the value through a re-export file is not in the set; checkLap finds the break.
export function buildImporterMap(filePaths: string[]): Map<string, Set<string>> {
    const importerMap = new Map<string, Set<string>>();
    const pythonPaths: string[] = [];
    for (const filePath of filePaths) {
        const isTsFile = filePath.endsWith(".ts");
        if (isTsFile)
            addImportsOfFile(importerMap, filePath);
        const isPython = isPythonFile(filePath);
        if (isPython)
            pythonPaths.push(filePath);
    }
    addPythonImports(importerMap, pythonPaths);
    return importerMap;
}
