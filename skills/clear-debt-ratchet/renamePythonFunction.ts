// Renames a Python function with renamePythonFunction.py and lists what the tool does not follow.
import { relative, resolve } from "node:path";
import { listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import { executePythonScript } from "./executePythonScript.ts";
import type { RenameReport } from "./renameExportedFunction.ts";
import { listOldNameLines } from "./renameLeftovers.ts";
import { listRepoFiles } from "./repoFiles.ts";

export interface PythonPaths {
    parsedPaths: string[];
    unparsedPaths: string[];
}

function listPythonFiles(repoRoot: string): string[] {
    const pythonPaths: string[] = [];
    for (const path of listRepoFiles(repoRoot)) {
        const isPython = path.endsWith(".py");
        if (isPython)
            pythonPaths.push(path);
    }
    return pythonPaths;
}

export function listPythonPaths(repoRoot: string): PythonPaths {
    const pythonPaths = listPythonFiles(repoRoot);
    const unparsedPaths = listUnparsedPythonPaths(pythonPaths);
    const parsedPaths: string[] = [];
    for (const path of pythonPaths) {
        const isUnparsed = unparsedPaths.includes(path);
        if (!isUnparsed)
            parsedPaths.push(path);
    }
    return { parsedPaths, unparsedPaths };
}

// Throws RefusedRenameError for a name that the rename refuses. Changes no file.
export function validatePythonRename(repoRoot: string, filePath: string, oldName: string, newName: string, line?: number): void {
    const { parsedPaths } = listPythonPaths(repoRoot);
    const request = { repoRoot, file: filePath, oldName, newName, line, files: parsedPaths, isCheckOnly: true };
    executePythonScript(resolve(import.meta.dirname, "renamePythonFunction.py"), request);
}

export function renamePythonFunction(repoRoot: string, filePath: string, oldName: string, newName: string, line?: number): RenameReport {
    const { parsedPaths, unparsedPaths } = listPythonPaths(repoRoot);
    const leftoverLines: string[] = [];
    for (const path of unparsedPaths)
        leftoverLines.push(`leftover: ${relative(repoRoot, path)} does not parse. The rename did not read it.`);
    const request = { repoRoot, file: filePath, oldName, newName, line, files: parsedPaths };
    const answer = executePythonScript<{ changedFiles: number; notes: string[] }>(resolve(import.meta.dirname, "renamePythonFunction.py"), request);
    leftoverLines.push(...answer.notes);
    // leftoverLines.push(...listOldNameLines(repoRoot, oldName, /\.(py|sh|json|md|toml|yaml|yml|cfg|ini|txt)$/));
    leftoverLines.push(...listOldNameLines(repoRoot, oldName, /\.py$/));
    // A warning is not a place: the rename helper gets it as an instruction.
    // leftoverLines.push(`left for you: the Python rename tool does not follow getattr, strings, importlib or entry points. Search for ${oldName} by hand.`);
    return { changedFiles: answer.changedFiles, leftoverLines };
}
