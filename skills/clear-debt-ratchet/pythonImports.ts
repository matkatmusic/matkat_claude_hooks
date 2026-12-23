// Runs pythonImports.py, which changes the imports of renamed Python files.
// import { readFileSync } from "node:fs";
import { readTextIfPresent } from "./listedFiles.ts";
import { basename } from "node:path";
import { isPythonFile, listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import { executePythonScript } from "./executePythonScript.ts";
import { listRepoFiles } from "./repoFiles.ts";

export interface PythonFile { path: string; source: string }
export interface PythonImports { files: PythonFile[]; unresolvedLines: string[] }
export interface PythonChanges { newSources: Map<string, string>; unresolvedLines: string[] }

function splitUnparsedFiles(files: PythonFile[]): PythonImports {
    const paths: string[] = [];
    for (const file of files)
        paths.push(file.path);
    const unparsedPaths = new Set(listUnparsedPythonPaths(paths));
    const split: PythonImports = { files: [], unresolvedLines: [] };
    for (const file of files) {
        const isUnparsed = unparsedPaths.has(file.path);
        if (isUnparsed)
            split.unresolvedLines.push(`leftover: ${file.path} does not parse. Its imports were not changed.`);
        else
            split.files.push(file);
    }
    return split;
}

export function formatPythonImports(files: PythonFile[], repoRoot: string, renames: Map<string, string>): PythonImports {
    const hasFiles = files.length > 0;
    if (!hasFiles)
        return { files: [], unresolvedLines: [] };
    const split = splitUnparsedFiles(files);
    const input = { files: split.files, repoRoot, renames: Object.fromEntries(renames) };
    const answer = executePythonScript<PythonImports>(`${import.meta.dirname}/pythonImports.py`, input);
    return { files: answer.files, unresolvedLines: [...split.unresolvedLines, ...answer.unresolvedLines] };
}

export function listOldPythonStems(renames: Map<string, string>): Set<string> {
    const oldStems = new Set<string>();
    for (const oldPath of renames.keys()) {
        const isPythonName = isPythonFile(oldPath);
        if (isPythonName)
            oldStems.add(basename(oldPath, ".py"));
    }
    return oldStems;
}

// No field when no .py file got a new name: the loop then starts no search.
export function listRenamedPythonStems(renames: Map<string, string>): string[] | undefined {
    const stems = [...listOldPythonStems(renames)];
    const hasNoStem = stems.length === 0;
    if (hasNoStem)
        return undefined;
    return stems;
}

// A written path in a .py file changes only when a .py file is renamed.
export function isPythonPathText(filePath: string, renames: Map<string, string>): boolean {
    const pythonPattern = /\.py$/;
    const isPythonText = pythonPattern.test(filePath);
    const hasPythonRename = listOldPythonStems(renames).size > 0;
    return isPythonText && hasPythonRename;
}

function containsStem(source: string, stems: Set<string>): boolean {
    for (const stem of stems) {
        const holdsStem = source.includes(stem);
        if (holdsStem)
            return true;
    }
    return false;
}

// Only a .py file that names an old stem can hold an import of it.
function listImporterFiles(repoRoot: string, oldStems: Set<string>): PythonFile[] {
    const files: PythonFile[] = [];
    for (const path of listRepoFiles(repoRoot)) {
        const isPythonName = isPythonFile(path);
        if (isPythonName) {
            // const source = readFileSync(path, "utf8");
            const source = readTextIfPresent(path);
            if (source === undefined)
                continue;
            const namesOldStem = containsStem(source, oldStems);
            if (namesOldStem)
                files.push({ path, source });
        }
    }
    return files;
}

export function collectPythonChanges(repoRoot: string, renames: Map<string, string>): PythonChanges {
    const changes: PythonChanges = { newSources: new Map(), unresolvedLines: [] };
    const oldStems = listOldPythonStems(renames);
    const hasPythonRename = oldStems.size > 0;
    if (!hasPythonRename)
        return changes;
    const imports = formatPythonImports(listImporterFiles(repoRoot, oldStems), repoRoot, renames);
    for (const file of imports.files)
        changes.newSources.set(file.path, file.source);
    changes.unresolvedLines.push(...imports.unresolvedLines);
    // changes.unresolvedLines.push("left for you: Python file renames do not follow importlib, __import__ or module names built at run time. Check them by hand.");
    // A warning is not a place: the repair agent gets it as an instruction.
    // changes.unresolvedLines.push("left for you: Python file renames do not follow __import__ or module names built at run time. Check them by hand.");
    return changes;
}
