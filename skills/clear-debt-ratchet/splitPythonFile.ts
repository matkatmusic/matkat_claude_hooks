// Cuts long .py files with splitPythonFile.py. A file that it cannot cut stays for a helper.
import { resolve } from "node:path";
import { countFileLines } from "../../debt-ratchet/debtCompute.ts";
import { executePythonScript } from "./executePythonScript.ts";
import { listPythonPaths } from "./renamePythonFunction.ts";
import type { SplitReport } from "./splitLongFiles.ts";

// Old lines:
// // undefined: the file is not cut.
// function splitPythonFile(repoRoot: string, filePath: string, maxFileLines: number): string | undefined {
//         return undefined;
//         return undefined;
//     const answer = executePythonScript<{ newPath: string | null }>(resolve(import.meta.dirname, "splitPythonFile.py"), request);
//     return answer.newPath ?? undefined;
//         const newPath = splitPythonFile(repoRoot, filePath, maxFileLines);
//         if (newPath === undefined) {
//         cutReport.newFiles.push(newPath);
//         queue.push(...listLongPaths([filePath, newPath], maxFileLines));
// The new part files. Empty: the file is not cut.
function splitPythonFile(repoRoot: string, filePath: string, maxFileLines: number): string[] {
    const isPython = filePath.endsWith(".py");
    if (!isPython)
        return [];
    const files = listPythonPaths(repoRoot).parsedPaths;
    const isParsed = files.includes(filePath);
    if (!isParsed)
        return [];
    const request = { repoRoot, file: filePath, maxFileLines, files };
    const answer = executePythonScript<{ newPaths: string[] }>(resolve(import.meta.dirname, "splitPythonFile.py"), request);
    return answer.newPaths;
}

function listLongPaths(filePaths: string[], maxFileLines: number): string[] {
    const longPaths: string[] = [];
    for (const filePath of filePaths) {
        const isLong = countFileLines(filePath) > maxFileLines;
        if (isLong)
            longPaths.push(filePath);
    }
    return longPaths;
}

// Takes each .py file that it can cut out of the files left for a helper.
export function addPythonSplits(repoRoot: string, report: SplitReport, maxFileLines: number): SplitReport {
    const cutReport: SplitReport = { newFiles: [...report.newFiles], leftFiles: [] };
    const queue = [...report.leftFiles];
    while (queue.length > 0) {
        const filePath = queue.shift()!;
        const newPaths = splitPythonFile(repoRoot, filePath, maxFileLines);
        if (newPaths.length === 0) {
            cutReport.leftFiles.push(filePath);
            continue;
        }
        cutReport.newFiles.push(...newPaths);
        queue.push(...listLongPaths([filePath, ...newPaths], maxFileLines));
    }
    return cutReport;
}
