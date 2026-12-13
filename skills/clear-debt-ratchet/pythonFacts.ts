import { spawnSync } from "node:child_process";
import { getPythonCommand, listUnparsedPythonPaths } from "../../debt-ratchet/debtPython.ts";
import type { ExportedValue } from "./exportedValues.ts";

// export interface PythonFacts { functionNames: string[]; hasImportWork: boolean; importedFiles: string[] }
export interface PythonFacts { functionNames: string[]; hasImportWork: boolean; importedFiles: string[]; exportedValues: ExportedValue[] }

function listParsedPythonPaths(filePaths: string[]): string[] {
    const unparsedPaths = new Set(listUnparsedPythonPaths(filePaths));
    const parsedPaths: string[] = [];
    for (const filePath of filePaths) {
        const isUnparsed = unparsedPaths.has(filePath);
        if (!isUnparsed)
            parsedPaths.push(filePath);
    }
    return parsedPaths;
}

export function readPythonFacts(filePaths: string[]): Record<string, PythonFacts> {
    const [command, ...commandArguments] = getPythonCommand();
    const scriptPath = `${import.meta.dirname}/listPythonFacts.py`;
    const input = JSON.stringify({ files: listParsedPythonPaths(filePaths) });
    const result = spawnSync(command, [...commandArguments, "-B", scriptPath], { input, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (result.status !== 0)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout);
}
